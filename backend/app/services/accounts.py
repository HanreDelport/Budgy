from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models import Account, Transaction, TransactionType


def calculate_balance(db: Session, account: Account) -> Decimal:
    """Balance is derived, never stored: starting_balance + signed sum of transactions."""
    signed = case(
        (Transaction.type == TransactionType.expense, -Transaction.amount),
        (Transaction.type.in_([TransactionType.income, TransactionType.reconciliation]), Transaction.amount),
        else_=0,  # transfers: handled when we design them
    )
    total = db.scalar(
        select(func.coalesce(func.sum(signed), 0)).where(Transaction.account_id == account.id)
    )
    return account.starting_balance + Decimal(total)