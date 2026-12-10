import datetime as dt
import uuid
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models import TransactionType

CreatableType = Literal[TransactionType.income, TransactionType.expense]


class TransactionCreate(BaseModel):
    account_id: uuid.UUID
    category_id: uuid.UUID | None = None
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    type: CreatableType
    date: dt.date
    note: str | None = Field(default=None, max_length=255)

    @field_validator("date")
    @classmethod
    def date_not_in_future(cls, v: dt.date) -> dt.date:
        if v > dt.date.today():
            raise ValueError("Date cannot be in the future")
        return v

class TransactionDetailsUpdate(TransactionCreate):
    pass  # same fields; edited as one discrete action


class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    account_id: uuid.UUID
    category_id: uuid.UUID | None
    amount: Decimal
    type: TransactionType
    date: dt.date
    note: str | None
    created_at: dt.datetime