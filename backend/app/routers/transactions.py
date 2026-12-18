import datetime as dt
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Account, Category, Transaction, TransactionType, User
from app.schemas.transaction import (
    TransactionCreate,
    TransactionDetailsUpdate,
    TransactionResponse,
)
from app.services.goals import available_map, ensure_not_overdrawn

router = APIRouter(prefix="/transactions", tags=["transactions"])


def _get_owned_transaction(db: Session, user: User, transaction_id: uuid.UUID) -> Transaction:
    txn = db.scalar(
        select(Transaction).where(
            Transaction.id == transaction_id, Transaction.user_id == user.id
        )
    )
    if txn is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transaction not found")
    return txn


def _validate_refs(
    db: Session,
    user: User,
    account_id: uuid.UUID,
    category_id: uuid.UUID | None,
    type_: TransactionType,
) -> None:
    account = db.scalar(
        select(Account.id).where(Account.id == account_id, Account.user_id == user.id)
    )
    if account is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Account not found")
    if category_id is not None:
        category = db.scalar(
            select(Category).where(Category.id == category_id, Category.user_id == user.id)
        )
        if category is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Category not found")
        if category.kind.value != type_.value:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"A {type_.value} transaction needs a {type_.value} category",
            )


@router.post("", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(
    data: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _validate_refs(db, current_user, data.account_id, data.category_id, data.type)
    before = available_map(db, current_user.id, [data.account_id])
    txn = Transaction(
        user_id=current_user.id,
        account_id=data.account_id,
        category_id=data.category_id,
        amount=data.amount,
        type=data.type,
        date=data.date,
        note=data.note,
    )
    db.add(txn)
    db.flush()
    ensure_not_overdrawn(db, current_user.id, before)
    db.commit()
    db.refresh(txn)
    return txn


@router.get("", response_model=list[TransactionResponse])
def list_transactions(
    account_id: uuid.UUID | None = None,
    category_id: uuid.UUID | None = None,
    type: TransactionType | None = None,
    date_from: dt.date | None = None,
    date_to: dt.date | None = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Transaction).where(Transaction.user_id == current_user.id)
    if account_id is not None:
        query = query.where(Transaction.account_id == account_id)
    if category_id is not None:
        query = query.where(Transaction.category_id == category_id)
    if type is not None:
        query = query.where(Transaction.type == type)
    if date_from is not None:
        query = query.where(Transaction.date >= date_from)
    if date_to is not None:
        query = query.where(Transaction.date <= date_to)
    query = query.order_by(Transaction.date.desc(), Transaction.created_at.desc())
    return db.scalars(query.limit(limit).offset(offset)).all()


@router.get("/{transaction_id}", response_model=TransactionResponse)
def get_transaction(
    transaction_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _get_owned_transaction(db, current_user, transaction_id)


@router.put("/{transaction_id}/details", response_model=TransactionResponse)
def update_transaction_details(
    transaction_id: uuid.UUID,
    data: TransactionDetailsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    txn = _get_owned_transaction(db, current_user, transaction_id)
    if txn.type not in (TransactionType.income, TransactionType.expense):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Only income and expense transactions can be edited. Delete this one instead.",
        )
    _validate_refs(db, current_user, data.account_id, data.category_id, data.type)
    before = available_map(db, current_user.id, [txn.account_id, data.account_id])
    txn.account_id = data.account_id
    txn.category_id = data.category_id
    txn.amount = data.amount
    txn.type = data.type
    txn.date = data.date
    txn.note = data.note
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "This recurring payment already has a transaction on that date",
        )
    ensure_not_overdrawn(db, current_user.id, before)
    db.commit()
    db.refresh(txn)
    return txn


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(
    transaction_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    txn = _get_owned_transaction(db, current_user, transaction_id)
    before = available_map(db, current_user.id, [txn.account_id])
    db.delete(txn)
    db.flush()
    ensure_not_overdrawn(db, current_user.id, before)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)