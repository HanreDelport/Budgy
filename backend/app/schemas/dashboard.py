import uuid
from decimal import Decimal

from pydantic import BaseModel


class NetWorthResponse(BaseModel):
    net_worth: Decimal


class CategorySpending(BaseModel):
    category_id: uuid.UUID | None  # None = uncategorised
    name: str
    color: str
    total: Decimal