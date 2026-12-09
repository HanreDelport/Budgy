import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models import CategoryKind

HEX_COLOR = r"^#[0-9a-fA-F]{6}$"


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    kind: CategoryKind
    color: str = Field(default="#64748b", pattern=HEX_COLOR)
    icon: str = Field(default="tag", min_length=1, max_length=50)


class CategoryDetailsUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    color: str = Field(pattern=HEX_COLOR)
    icon: str = Field(min_length=1, max_length=50)


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    kind: CategoryKind
    color: str
    icon: str
    is_default: bool
    created_at: datetime