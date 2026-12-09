import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Category, CategoryKind, User
from app.schemas.category import CategoryCreate, CategoryDetailsUpdate, CategoryResponse

router = APIRouter(prefix="/categories", tags=["categories"])


def _get_owned_category(db: Session, user: User, category_id: uuid.UUID) -> Category:
    category = db.scalar(
        select(Category).where(Category.id == category_id, Category.user_id == user.id)
    )
    if category is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Category not found")
    return category


def _ensure_name_free(
    db: Session, user: User, kind: CategoryKind, name: str, exclude_id: uuid.UUID | None = None
) -> None:
    query = select(Category.id).where(
        Category.user_id == user.id,
        Category.kind == kind,
        func.lower(Category.name) == name.lower(),
    )
    if exclude_id is not None:
        query = query.where(Category.id != exclude_id)
    if db.scalar(query) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, f"You already have a {kind.value} category with that name")


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    data: CategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    name = data.name.strip()
    _ensure_name_free(db, current_user, data.kind, name)
    category = Category(
        user_id=current_user.id, name=name, kind=data.kind, color=data.color, icon=data.icon
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.get("", response_model=list[CategoryResponse])
def list_categories(
    kind: CategoryKind | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Category).where(Category.user_id == current_user.id)
    if kind is not None:
        query = query.where(Category.kind == kind)
    return db.scalars(query.order_by(Category.kind, Category.name)).all()


@router.get("/{category_id}", response_model=CategoryResponse)
def get_category(
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _get_owned_category(db, current_user, category_id)


@router.put("/{category_id}/details", response_model=CategoryResponse)
def update_category_details(
    category_id: uuid.UUID,
    data: CategoryDetailsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    category = _get_owned_category(db, current_user, category_id)
    name = data.name.strip()
    _ensure_name_free(db, current_user, category.kind, name, exclude_id=category.id)
    category.name = name
    category.color = data.color
    category.icon = data.icon
    db.commit()
    db.refresh(category)
    return category


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    category = _get_owned_category(db, current_user, category_id)
    db.delete(category)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)