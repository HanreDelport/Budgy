from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import Account


def calculate_balance(db: Session, account: Account) -> Decimal:
    """Balance is derived, never stored.

    This will later be changed to: starting_balance + sum of this account's transactions.
    """
    return account.starting_balance