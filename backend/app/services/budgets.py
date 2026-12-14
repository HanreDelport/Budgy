import calendar
import datetime as dt
import uuid
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Budget, Transaction, TransactionType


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