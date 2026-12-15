import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Budget, Category, CategoryKind, User
from app.schemas.budget import BudgetSet, BudgetsOverviewResponse, OverallBudgetResponse
from app.services.budgets import (
    category_budgets_total,
    ensure_overall_covers_categories,
    find_category_budget,
    find_overall_budget,
    month_bounds,
    overall_status,
    overview,
)

router = APIRouter(prefix="/budgets", tags=["budgets"])

Month = Annotated[str, Path(pattern=r"^20\d{2}-(0[1-9]|1[0-2])$", description="YYYY-MM")]


def _get_expense_category(db: Session, user: User, category_id: uuid.UUID) -> Category:
    category = db.scalar(
        select(Category).where(Category.id == category_id, Category.user_id == user.id)
    )
    if category is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Category not found")
    if category.kind != CategoryKind.expense:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, "Only expense categories can have a budget"
        )
    return category


@router.get("/{month}", response_model=BudgetsOverviewResponse)
def get_budgets(
    month: Month,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return overview(db, current_user.id, month)


@router.get("/overall/{month}", response_model=OverallBudgetResponse)
def get_overall_budget(
    month: Month,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return overall_status(db, current_user.id, month)


@router.put("/overall/{month}", response_model=OverallBudgetResponse)
def set_overall_budget(
    month: Month,
    data: BudgetSet,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    start, _ = month_bounds(month)
    allocated = category_budgets_total(db, current_user.id, start)
    if data.amount < allocated:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            f"Overall budget can't be less than your category budgets ({allocated}). "
            "Lower or remove some category budgets first.",
        )
    budget = find_overall_budget(db, current_user.id, start)
    if budget is None:
        db.add(Budget(user_id=current_user.id, month=start, category_id=None, amount=data.amount))
    else:
        budget.amount = data.amount
    db.commit()
    return overall_status(db, current_user.id, month)


@router.delete("/overall/{month}", status_code=status.HTTP_204_NO_CONTENT)
def remove_overall_budget(
    month: Month,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    start, _ = month_bounds(month)
    if category_budgets_total(db, current_user.id, start) > 0:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Remove your category budgets for this month first.",
        )
    budget = find_overall_budget(db, current_user.id, start)
    if budget is not None:
        db.delete(budget)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/category/{month}/{category_id}", response_model=BudgetsOverviewResponse)
def set_category_budget(
    month: Month,
    category_id: uuid.UUID,
    data: BudgetSet,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_expense_category(db, current_user, category_id)
    start, _ = month_bounds(month)
    budget = find_category_budget(db, current_user.id, start, category_id)
    if budget is None:
        db.add(
            Budget(user_id=current_user.id, month=start, category_id=category_id, amount=data.amount)
        )
    else:
        budget.amount = data.amount
    db.flush()  # autoflush is off, so the sum below must see this change
    notice = ensure_overall_covers_categories(db, current_user.id, start)
    db.commit()
    return overview(db, current_user.id, month, notice)


@router.delete("/category/{month}/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_category_budget(
    month: Month,
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    start, _ = month_bounds(month)
    budget = find_category_budget(db, current_user.id, start, category_id)
    if budget is not None:  # the overall budget is left as it is
        db.delete(budget)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)