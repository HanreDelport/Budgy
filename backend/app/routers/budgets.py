from typing import Annotated

from fastapi import APIRouter, Depends, Path, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import Budget, User
from app.schemas.budget import BudgetSet, OverallBudgetResponse
from app.services.budgets import find_overall_budget, month_bounds, overall_status

router = APIRouter(prefix="/budgets", tags=["budgets"])

Month = Annotated[str, Path(pattern=r"^20\d{2}-(0[1-9]|1[0-2])$", description="YYYY-MM")]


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
    budget = find_overall_budget(db, current_user.id, start)
    if budget is not None:
        db.delete(budget)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)