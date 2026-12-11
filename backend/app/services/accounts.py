from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models import Account, Transaction, TransactionType

# Expense subtracts; income and reconciliation add (reconciliation amounts carry their own sign)
SIGNED_AMOUNT = case(
    (Transaction.type == TransactionType.expense, -Transaction.amount),
    (Transaction.type.in_([TransactionType.income, TransactionType.reconciliation]), Transaction.amount),
    else_=0,  # transfers: handled when we design them
)


def calculate_balance(db: Session, account: Account) -> Decimal:
    """Balance is derived, never stored: starting_balance + signed sum of transactions."""
    total = db.scalar(
        select(func.coalesce(func.sum(SIGNED_AMOUNT), 0)).where(Transaction.account_id == account.id)
    )
    return account.starting_balance + Decimal(total)