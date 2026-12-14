from decimal import Decimal

from pydantic import BaseModel, Field


class BudgetSet(BaseModel):
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)


class OverallBudgetResponse(BaseModel):
    month: str  # YYYY-MM
    amount: Decimal | None  # None = no budget set for this month
    spent: Decimal
    remaining: Decimal | None  # negative when over budget
    percent_used: Decimal | None
    over_budget: bool