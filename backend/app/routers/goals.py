import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

import datetime as dt

from app.database import get_db
from app.dependencies import get_current_user
from app.models import (
    Account,
    GoalEntry,
    GoalEntryKind,
    SavingsGoal,
    Transaction,
    TransactionType,
    User,
)
from app.routers.transactions import _validate_refs
from app.schemas.goal import (
    ContributionCreate,
    GoalCreate,
    GoalDetailResponse,
    GoalDetailsUpdate,
    GoalResponse,
    ReleaseCreate,
    SpendCreate,
)
from app.services.goals import (
    available_balance,
    goal_detail,
    goal_list,
    reserved_for_goal_account,
)


router = APIRouter(prefix="/goals", tags=["goals"])


def _get_owned_goal(db: Session, user: User, goal_id: uuid.UUID) -> SavingsGoal:
    goal = db.scalar(
        select(SavingsGoal).where(SavingsGoal.id == goal_id, SavingsGoal.user_id == user.id)
    )
    if goal is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Goal not found")
    return goal


def _get_owned_account(db: Session, user: User, account_id: uuid.UUID) -> Account:
    account = db.scalar(
        select(Account).where(Account.id == account_id, Account.user_id == user.id)
    )
    if account is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Account not found")
    return account


def _resolve_account(
    db: Session, user: User, goal: SavingsGoal, account_id: uuid.UUID | None
) -> Account:
    """A goal with a linked account always uses it; otherwise the caller must choose."""
    if goal.linked_account_id is not None:
        if account_id is not None and account_id != goal.linked_account_id:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "This goal always uses its linked account",
            )
        account_id = goal.linked_account_id
    elif account_id is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Choose an account")
    return _get_owned_account(db, user, account_id)


def _ensure_reserved(db: Session, goal: SavingsGoal, account: Account, amount) -> None:
    held = reserved_for_goal_account(db, goal.id, account.id)
    if amount > held:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            f"This goal only has {held} reserved on {account.name}",
        )


@router.post("", response_model=GoalDetailResponse, status_code=status.HTTP_201_CREATED)
def create_goal(
    data: GoalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.linked_account_id is not None:
        _get_owned_account(db, current_user, data.linked_account_id)
    goal = SavingsGoal(user_id=current_user.id, **data.model_dump())
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal_detail(db, goal)


@router.get("", response_model=list[GoalResponse])
def list_goals(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return goal_list(db, current_user.id)


@router.get("/{goal_id}", response_model=GoalDetailResponse)
def get_goal(
    goal_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return goal_detail(db, _get_owned_goal(db, current_user, goal_id))


@router.put("/{goal_id}/details", response_model=GoalDetailResponse)
def update_goal_details(
    goal_id: uuid.UUID,
    data: GoalDetailsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    goal = _get_owned_goal(db, current_user, goal_id)
    goal.name = data.name
    goal.target_amount = data.target_amount
    goal.target_date = data.target_date
    db.commit()
    db.refresh(goal)
    return goal_detail(db, goal)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(
    goal_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    goal = _get_owned_goal(db, current_user, goal_id)
    db.delete(goal)  # MySQL deletes its entries, which releases the reserved money
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{goal_id}/contributions", response_model=GoalDetailResponse, status_code=status.HTTP_201_CREATED
)
def add_contribution(
    goal_id: uuid.UUID,
    data: ContributionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    goal = _get_owned_goal(db, current_user, goal_id)
    account = _resolve_account(db, current_user, goal, data.account_id)
    available = available_balance(db, account)
    if data.amount > available:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            f"Not enough available balance on {account.name} (available: {available})",
        )
    db.add(
        GoalEntry(
            user_id=current_user.id,
            goal_id=goal.id,
            account_id=account.id,
            kind=GoalEntryKind.contribution,
            amount=data.amount,
            date=data.date,
            note=data.note,
        )
    )
    db.commit()
    return goal_detail(db, goal)


@router.post(
    "/{goal_id}/releases", response_model=GoalDetailResponse, status_code=status.HTTP_201_CREATED
)
def release_funds(
    goal_id: uuid.UUID,
    data: ReleaseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    goal = _get_owned_goal(db, current_user, goal_id)
    account = _resolve_account(db, current_user, goal, data.account_id)
    _ensure_reserved(db, goal, account, data.amount)
    db.add(
        GoalEntry(
            user_id=current_user.id,
            goal_id=goal.id,
            account_id=account.id,
            kind=GoalEntryKind.release,
            amount=-data.amount,
            date=dt.date.today(),
            note=data.note,
        )
    )
    db.commit()
    return goal_detail(db, goal)


@router.post(
    "/{goal_id}/spend", response_model=GoalDetailResponse, status_code=status.HTTP_201_CREATED
)
def spend_from_goal(
    goal_id: uuid.UUID,
    data: SpendCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    goal = _get_owned_goal(db, current_user, goal_id)
    account = _resolve_account(db, current_user, goal, data.account_id)
    _ensure_reserved(db, goal, account, data.amount)
    _validate_refs(db, current_user, account.id, data.category_id, TransactionType.expense)

    txn = Transaction(
        user_id=current_user.id,
        account_id=account.id,
        category_id=data.category_id,
        amount=data.amount,
        type=TransactionType.expense,
        date=data.date,
        note=data.note or f"Goal: {goal.name}",
    )
    db.add(txn)
    db.flush()  # gives the transaction an id to link to
    db.add(
        GoalEntry(
            user_id=current_user.id,
            goal_id=goal.id,
            account_id=account.id,
            kind=GoalEntryKind.spend,
            amount=-data.amount,
            date=data.date,
            note=data.note,
            transaction_id=txn.id,
        )
    )
    db.commit()
    return goal_detail(db, goal)