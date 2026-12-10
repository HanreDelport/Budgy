import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.models import AccountType


class AccountCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    type: AccountType
    starting_balance: Decimal = Field(default=Decimal("0.00"), max_digits=14, decimal_places=2)


class AccountDetailsUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    type: AccountType


class StartingBalanceUpdate(BaseModel):
    starting_balance: Decimal = Field(max_digits=14, decimal_places=2)


class AccountResponse(BaseModel):
    id: uuid.UUID
    name: str
    type: AccountType
    starting_balance: Decimal
    balance: Decimal  # derived
    created_at: datetime

class ReconcileRequest(BaseModel):
    balance: Decimal = Field(max_digits=14, decimal_places=2)  # the balance the user sets