import datetime as dt
import uuid
from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models import Account, GoalEntry, GoalEntryKind, SavingsGoal
from app.services.accounts import calculate_balance

from fastapi import HTTPException, status

MONTH_DAYS = Decimal("30.4375")
CENT = Decimal("0.01")
ZERO = Decimal("0")


def reserved_on_account(db: Session, account_id: uuid.UUID) -> Decimal:
    return Decimal(
        db.scalar(
            select(func.coalesce(func.sum(GoalEntry.amount), 0)).where(
                GoalEntry.account_id == account_id
            )
        )
    )


def reserved_for_goal_account(db: Session, goal_id: uuid.UUID, account_id: uuid.UUID) -> Decimal:
    return Decimal(
        db.scalar(
            select(func.coalesce(func.sum(GoalEntry.amount), 0)).where(
                GoalEntry.goal_id == goal_id, GoalEntry.account_id == account_id
            )
        )
    )


def available_balance(db: Session, account: Account) -> Decimal:
    return calculate_balance(db, account) - reserved_on_account(db, account.id)


def goal_totals(
    db: Session, user_id: uuid.UUID, goal_id: uuid.UUID | None = None
) -> dict[uuid.UUID, tuple[Decimal, Decimal, dt.date | None]]:
    """goal id -> (funded, spent, first contribution date), in one grouped query."""
    funded = func.sum(case((GoalEntry.kind != GoalEntryKind.spend, GoalEntry.amount), else_=0))
    spent_signed = func.sum(case((GoalEntry.kind == GoalEntryKind.spend, GoalEntry.amount), else_=0))
    first = func.min(case((GoalEntry.kind == GoalEntryKind.contribution, GoalEntry.date)))
    query = select(GoalEntry.goal_id, funded, spent_signed, first).where(
        GoalEntry.user_id == user_id
    )
    if goal_id is not None:
        query = query.where(GoalEntry.goal_id == goal_id)
    rows = db.execute(query.group_by(GoalEntry.goal_id)).all()
    return {gid: (Decimal(f), -Decimal(s), d) for gid, f, s, d in rows}


def goal_summary(
    goal: SavingsGoal, funded: Decimal, spent: Decimal, first_date: dt.date | None
) -> dict:
    today = dt.date.today()
    remaining = max(goal.target_amount - funded, ZERO)
    completed = funded >= goal.target_amount

    pace = None  # average funded per month since the first contribution
    if first_date is not None:
        months = max(Decimal((today - first_date).days) / MONTH_DAYS, Decimal(1))
        pace = (funded / months).quantize(CENT)

    projected = None
    if not completed and pace is not None and pace > 0:
        days = int(remaining / pace * MONTH_DAYS)
        if days <= 36500:
            projected = today + dt.timedelta(days=days)

    needed = None
    on_track = None
    if goal.target_date is not None and not completed:
        months_left = max(Decimal((goal.target_date - today).days) / MONTH_DAYS, Decimal(1))
        needed = (remaining / months_left).quantize(CENT)
        on_track = pace is not None and pace >= needed

    return {
        "id": goal.id,
        "name": goal.name,
        "target_amount": goal.target_amount,
        "target_date": goal.target_date,
        "linked_account_id": goal.linked_account_id,
        "funded": funded,
        "spent": spent,
        "reserved": funded - spent,
        "remaining": remaining,
        "percent_funded": (funded / goal.target_amount * 100).quantize(Decimal("0.1")),
        "completed": completed,
        "monthly_pace": pace,
        "projected_date": projected,
        "needed_per_month": needed,
        "on_track": on_track,
        "created_at": goal.created_at,
    }


def goal_list(db: Session, user_id: uuid.UUID) -> list[dict]:
    goals = db.scalars(
        select(SavingsGoal).where(SavingsGoal.user_id == user_id).order_by(SavingsGoal.created_at)
    ).all()
    totals = goal_totals(db, user_id)
    return [goal_summary(g, *totals.get(g.id, (ZERO, ZERO, None))) for g in goals]


def goal_detail(db: Session, goal: SavingsGoal) -> dict:
    totals = goal_totals(db, goal.user_id, goal.id).get(goal.id, (ZERO, ZERO, None))
    held = func.sum(GoalEntry.amount)
    reservations = db.execute(
        select(GoalEntry.account_id, Account.name, held)
        .select_from(GoalEntry)
        .join(Account, GoalEntry.account_id == Account.id)
        .where(GoalEntry.goal_id == goal.id)
        .group_by(GoalEntry.account_id, Account.name)
        .having(held != 0)
    ).all()
    entries = db.scalars(
        select(GoalEntry)
        .where(GoalEntry.goal_id == goal.id)
        .order_by(GoalEntry.date.desc(), GoalEntry.created_at.desc())
    ).all()
    return {
        **goal_summary(goal, *totals),
        "reservations": [
            {"account_id": a, "account_name": n, "reserved": Decimal(r)}
            for a, n, r in reservations
        ],
        "entries": entries,
    }


def reserved_by_account(db: Session, user_id: uuid.UUID) -> dict[uuid.UUID, Decimal]:
    rows = db.execute(
        select(GoalEntry.account_id, func.sum(GoalEntry.amount))
        .where(GoalEntry.user_id == user_id)
        .group_by(GoalEntry.account_id)
    ).all()
    return {account_id: Decimal(total) for account_id, total in rows}


def available_map(
    db: Session, user_id: uuid.UUID, account_ids: list[uuid.UUID]
) -> dict[uuid.UUID, Decimal]:
    accounts = db.scalars(
        select(Account).where(Account.user_id == user_id, Account.id.in_(account_ids))
    ).all()
    return {a.id: available_balance(db, a) for a in accounts}


def ensure_not_overdrawn(db: Session, user_id: uuid.UUID, before: dict[uuid.UUID, Decimal]) -> None:
    """Call after db.flush(). Blocks a change that pushes available below zero AND lower than it was."""
    accounts = db.scalars(select(Account).where(Account.id.in_(list(before)))).all()
    for account in accounts:
        now = available_balance(db, account)
        if now < 0 and now < before[account.id]:
            db.rollback()
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"This would use money reserved for savings goals on {account.name}. "
                "Release it from the goal first.",
            )