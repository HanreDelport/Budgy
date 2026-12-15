import calendar
import datetime as dt
import uuid
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Budget, Category, Transaction, TransactionType


def month_bounds(month: str) -> tuple[dt.date, dt.date]:
    """'2026-12' -> (2026-12-01, 2026-12-31)"""
    year, mon = (int(p) for p in month.split("-"))
    return dt.date(year, mon, 1), dt.date(year, mon, calendar.monthrange(year, mon)[1])


def find_overall_budget(db: Session, user_id: uuid.UUID, month_start: dt.date) -> Budget | None:
    return db.scalar(
        select(Budget).where(
            Budget.user_id == user_id,
            Budget.month == month_start,
            Budget.category_id.is_(None),
        )
    )


def find_category_budget(
    db: Session, user_id: uuid.UUID, month_start: dt.date, category_id: uuid.UUID
) -> Budget | None:
    return db.scalar(
        select(Budget).where(
            Budget.user_id == user_id,
            Budget.month == month_start,
            Budget.category_id == category_id,
        )
    )


def category_budgets_total(db: Session, user_id: uuid.UUID, month_start: dt.date) -> Decimal:
    return Decimal(
        db.scalar(
            select(func.coalesce(func.sum(Budget.amount), 0)).where(
                Budget.user_id == user_id,
                Budget.month == month_start,
                Budget.category_id.is_not(None),
            )
        )
    )


def ensure_overall_covers_categories(
    db: Session, user_id: uuid.UUID, month_start: dt.date
) -> str | None:
    """Keeps overall >= sum of category budgets. Returns a notice if it changed anything.
    Caller must flush first (autoflush is off) and commit after."""
    total = category_budgets_total(db, user_id, month_start)
    overall = find_overall_budget(db, user_id, month_start)
    if overall is None:
        db.add(Budget(user_id=user_id, month=month_start, category_id=None, amount=total))
        return "An overall budget was created to cover your category budgets."
    if overall.amount < total:
        overall.amount = total
        return "Your overall budget was raised to cover your category budgets."
    return None


def overall_status(db: Session, user_id: uuid.UUID, month: str) -> dict:
    start, end = month_bounds(month)
    spent = Decimal(
        db.scalar(
            select(func.coalesce(func.sum(Transaction.amount), 0)).where(
                Transaction.user_id == user_id,
                Transaction.type == TransactionType.expense,
                Transaction.date >= start,
                Transaction.date <= end,
            )
        )
    )
    budget = find_overall_budget(db, user_id, start)
    if budget is None:
        return {
            "month": month,
            "amount": None,
            "spent": spent,
            "remaining": None,
            "percent_used": None,
            "over_budget": False,
        }
    return {
        "month": month,
        "amount": budget.amount,
        "spent": spent,
        "remaining": budget.amount - spent,
        "percent_used": (spent / budget.amount * 100).quantize(Decimal("0.1")),
        "over_budget": spent > budget.amount,
    }


def category_statuses(db: Session, user_id: uuid.UUID, month: str) -> list[dict]:
    start, end = month_bounds(month)
    budgets = db.execute(
        select(Budget.category_id, Budget.amount, Category.name, Category.color)
        .join(Category, Budget.category_id == Category.id)
        .where(
            Budget.user_id == user_id,
            Budget.month == start,
            Budget.category_id.is_not(None),
        )
        .order_by(Category.name)
    ).all()
    spent_rows = db.execute(
        select(Transaction.category_id, func.sum(Transaction.amount))
        .where(
            Transaction.user_id == user_id,
            Transaction.type == TransactionType.expense,
            Transaction.category_id.is_not(None),
            Transaction.date >= start,
            Transaction.date <= end,
        )
        .group_by(Transaction.category_id)
    ).all()
    spent_by_category = {cid: Decimal(total) for cid, total in spent_rows}

    result = []
    for category_id, amount, name, color in budgets:
        spent = spent_by_category.get(category_id, Decimal("0"))
        result.append(
            {
                "category_id": category_id,
                "name": name,
                "color": color,
                "amount": amount,
                "spent": spent,
                "remaining": amount - spent,
                "percent_used": (spent / amount * 100).quantize(Decimal("0.1")),
                "over_budget": spent > amount,
            }
        )
    return result


def unallocated_status(
    overall: dict, categories: list[dict], allocated: Decimal
) -> dict | None:
    if overall["amount"] is None:
        return None
    amount = overall["amount"] - allocated
    # overall["spent"] is every expense; subtract what went to budgeted categories
    spent = overall["spent"] - sum((c["spent"] for c in categories), Decimal("0"))
    return {
        "amount": amount,
        "spent": spent,
        "remaining": amount - spent,
        "percent_used": (spent / amount * 100).quantize(Decimal("0.1")) if amount > 0 else None,
        "over_budget": spent > amount,
    }


def overview(db: Session, user_id: uuid.UUID, month: str, notice: str | None = None) -> dict:
    start, _ = month_bounds(month)
    overall = overall_status(db, user_id, month)
    categories = category_statuses(db, user_id, month)
    allocated = category_budgets_total(db, user_id, start)
    return {
        "month": month,
        "overall": overall,
        "categories": categories,
        "allocated": allocated,
        "unallocated": unallocated_status(overall, categories, allocated),
        "notice": notice,
    }