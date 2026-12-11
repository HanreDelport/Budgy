import datetime as dt
import uuid
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Account, Category, Transaction, TransactionType
from app.services.accounts import SIGNED_AMOUNT


def calculate_net_worth(db: Session, user_id: uuid.UUID) -> Decimal:
    starting = db.scalar(
        select(func.coalesce(func.sum(Account.starting_balance), 0)).where(
            Account.user_id == user_id
        )
    )
    moved = db.scalar(
        select(func.coalesce(func.sum(SIGNED_AMOUNT), 0)).where(Transaction.user_id == user_id)
    )
    return Decimal(starting) + Decimal(moved)


def spending_by_category(
    db: Session, user_id: uuid.UUID, date_from: dt.date, date_to: dt.date
) -> list[dict]:
    total = func.sum(Transaction.amount)
    rows = db.execute(
        select(Category.id, Category.name, Category.color, total)
        .select_from(Transaction)
        .outerjoin(Category, Transaction.category_id == Category.id)
        .where(
            Transaction.user_id == user_id,
            Transaction.type == TransactionType.expense,
            Transaction.date >= date_from,
            Transaction.date <= date_to,
        )
        .group_by(Category.id, Category.name, Category.color)
        .order_by(total.desc())
    ).all()
    return [
        {
            "category_id": cid,
            "name": name or "Uncategorised",  # NULL category from the outer join
            "color": color or "#64748b",
            "total": Decimal(amount),
        }
        for cid, name, color, amount in rows
    ]