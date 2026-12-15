import uuid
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


class CategoryBudgetResponse(BaseModel):
    category_id: uuid.UUID
    name: str
    color: str
    amount: Decimal
    spent: Decimal
    remaining: Decimal  # negative when over budget
    percent_used: Decimal
    over_budget: bool


class BudgetsOverviewResponse(BaseModel):
    month: str
    overall: OverallBudgetResponse
    categories: list[CategoryBudgetResponse]
    allocated: Decimal  # sum of this month's category budgets
    notice: str | None = None  # set when the overall budget was created/raised automatically