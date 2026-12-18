import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session
import datetime as dt
from decimal import Decimal

from app.database import get_db
from app.dependencies import get_current_user
from app.models import (
    Account, 
    Transaction,
    TransactionType, 
    User, 
    RecurringTemplate, 
    SavingsGoal, 
    GoalEntry)
from app.schemas.account import (
    AccountCreate,
    AccountDetailsUpdate,
    AccountResponse,
    ReconcileRequest,
)
from app.services.accounts import calculate_balance
from app.services.goals import available_map, ensure_not_overdrawn, reserved_by_account, reserved_on_account

router = APIRouter(prefix="/accounts", tags=["accounts"])


def _get_owned_account(db: Session, user: User, account_id: uuid.UUID) -> Account:
    # Filtering by user_id means other users' accounts look like they don't exist
    account = db.scalar(
        select(Account).where(Account.id == account_id, Account.user_id == user.id)
    )
    if account is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Account not found")
    return account


def _to_response(db: Session, account: Account, reserved: Decimal | None = None) -> AccountResponse:
    balance = calculate_balance(db, account)
    if reserved is None:
        reserved = reserved_on_account(db, account.id)
    return AccountResponse(
        id=account.id,
        name=account.name,
        type=account.type,
        starting_balance=account.starting_balance,
        balance=balance,
        reserved=reserved,
        available=balance - reserved,
        created_at=account.created_at,
    )


@router.post("", response_model=AccountResponse, status_code=status.HTTP_201_CREATED)
def create_account(
    data: AccountCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    account = Account(
        user_id=current_user.id,
        name=data.name,
        type=data.type,
        starting_balance=data.starting_balance,
    )
    db.add(account)
    db.commit()
    db.refresh(account)
    return _to_response(db, account)


@router.get("", response_model=list[AccountResponse])
def list_accounts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    accounts = db.scalars(
        select(Account).where(Account.user_id == current_user.id).order_by(Account.created_at)
    ).all()
    reserved = reserved_by_account(db, current_user.id)
    return [_to_response(db, a, reserved.get(a.id, Decimal("0"))) for a in accounts]


@router.get("/{account_id}", response_model=AccountResponse)
def get_account(
    account_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _to_response(db, _get_owned_account(db, current_user, account_id))


@router.put("/{account_id}/details", response_model=AccountResponse)
def update_account_details(
    account_id: uuid.UUID,
    data: AccountDetailsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    account = _get_owned_account(db, current_user, account_id)
    account.name = data.name
    account.type = data.type
    db.commit()
    db.refresh(account)
    return _to_response(db, account)

@router.post("/{account_id}/reconcile", response_model=AccountResponse)
def reconcile_account(
    account_id: uuid.UUID,
    data: ReconcileRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    account = _get_owned_account(db, current_user, account_id)
    delta = data.balance - calculate_balance(db, account)
    if delta != 0:  # already correct: leave the ledger alone
        before = available_map(db, current_user.id, [account.id])
        db.add(
            Transaction(
                user_id=current_user.id,
                account_id=account.id,
                category_id=None,
                amount=delta,  # signed: negative lowers the balance
                type=TransactionType.reconciliation,
                date=dt.date.today(),
                note="Balance adjustment",
            )
        )
        db.flush()
        ensure_not_overdrawn(db, current_user.id, before)
        db.commit()
    return _to_response(db, account)

@router.delete("/{account_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    account_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    account = _get_owned_account(db, current_user, account_id)
    has_transactions = db.scalar(
        select(Transaction.id).where(Transaction.account_id == account.id).limit(1)
    )
    if has_transactions is not None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "This account has transactions. Delete them first.",
        )

    has_templates = db.scalar(
        select(RecurringTemplate.id).where(RecurringTemplate.account_id == account.id).limit(1)
    )
    if has_templates is not None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Recurring templates use this account. Delete them first.",
        )

    used_by_goals = db.scalar(
        select(SavingsGoal.id).where(SavingsGoal.linked_account_id == account.id).limit(1)
    ) or db.scalar(select(GoalEntry.id).where(GoalEntry.account_id == account.id).limit(1))
    if used_by_goals is not None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Savings goals use this account. Delete those goals first.",
        )

    db.delete(account)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)