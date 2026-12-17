import datetime as dt
import uuid
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models import Frequency, TransactionType
from app.schemas.transaction import CreatableType


class _RecurringFields(BaseModel):
    account_id: uuid.UUID
    category_id: uuid.UUID | None = None
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    type: CreatableType
    day_of_month: int = Field(ge=1, le=31)
    end_date: dt.date | None = None
    note: str | None = Field(default=None, max_length=255)  


class RecurringCreate(_RecurringFields):
    frequency: Frequency = Frequency.monthly
    start_date: dt.date

    @field_validator("start_date")
    @classmethod
    def start_not_too_old(cls, v: dt.date) -> dt.date:
        today = dt.date.today()
        try:
            earliest = today.replace(year=today.year - 1)
        except ValueError:  # today is 29 Feb
            earliest = today.replace(year=today.year - 1, day=28)
        if v < earliest:
            raise ValueError("Start date can be at most 12 months back")
        return v

    @model_validator(mode="after")
    def end_after_start(self):
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("End date can't be before the start date")
        return self


class RecurringDetailsUpdate(_RecurringFields):
    pass  # end_date vs start_date is checked in the router (12b)


class RecurringResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    account_id: uuid.UUID
    category_id: uuid.UUID | None
    amount: Decimal
    type: TransactionType
    frequency: Frequency
    day_of_month: int
    start_date: dt.date
    end_date: dt.date | None
    active: bool
    next_due_date: dt.date
    note: str | None 
    created_at: dt.datetime

class GenerateDueResponse(BaseModel):
    created: int