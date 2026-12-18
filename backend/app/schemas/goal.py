import datetime as dt
import uuid
from decimal import Decimal
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, field_validator

from app.models import GoalEntryKind


def _not_future(v: dt.date) -> dt.date:
    if v > dt.date.today():
        raise ValueError("Date cannot be in the future")
    return v


PastOrToday = Annotated[dt.date, AfterValidator(_not_future)]
Amount = Annotated[Decimal, Field(gt=0, max_digits=14, decimal_places=2)]


class _GoalFields(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    target_amount: Amount
    target_date: dt.date | None = None


class GoalCreate(_GoalFields):
    linked_account_id: uuid.UUID | None = None

    @field_validator("target_date")
    @classmethod
    def target_not_past(cls, v: dt.date | None) -> dt.date | None:
        if v is not None and v < dt.date.today():
            raise ValueError("Target date can't be in the past")
        return v


class GoalDetailsUpdate(_GoalFields):
    pass  # the linked account can't be changed after creation


# account_id is optional: a goal with a linked account uses it automatically
class ContributionCreate(BaseModel):
    account_id: uuid.UUID | None = None
    amount: Amount
    date: PastOrToday
    note: str | None = Field(default=None, max_length=255)


class ReleaseCreate(BaseModel):
    account_id: uuid.UUID | None = None
    amount: Amount
    note: str | None = Field(default=None, max_length=255)


class SpendCreate(BaseModel):
    account_id: uuid.UUID | None = None
    category_id: uuid.UUID | None = None
    amount: Amount
    date: PastOrToday
    note: str | None = Field(default=None, max_length=255)


class GoalEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    goal_id: uuid.UUID
    account_id: uuid.UUID
    kind: GoalEntryKind
    amount: Decimal  # signed
    date: dt.date
    note: str | None
    transaction_id: uuid.UUID | None
    created_at: dt.datetime


class GoalReservation(BaseModel):
    account_id: uuid.UUID
    account_name: str
    reserved: Decimal


class GoalResponse(BaseModel):
    id: uuid.UUID
    name: str
    target_amount: Decimal
    target_date: dt.date | None
    linked_account_id: uuid.UUID | None
    funded: Decimal  # contributions - releases: counts towards the target
    spent: Decimal  # used up through "spend"
    reserved: Decimal  # funded - spent: currently held back in accounts
    remaining: Decimal  # target - funded, never below 0
    percent_funded: Decimal
    completed: bool
    monthly_pace: Decimal | None  # None until there is a contribution
    projected_date: dt.date | None = None
    needed_per_month: Decimal | None  # only with a target date
    on_track: bool | None  # only with a target date
    created_at: dt.datetime


class GoalDetailResponse(GoalResponse):
    reservations: list[GoalReservation]
    entries: list[GoalEntryResponse]