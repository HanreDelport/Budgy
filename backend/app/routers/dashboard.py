import datetime as dt

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import User
from app.schemas.dashboard import CategorySpending, NetWorthResponse
from app.services.dashboard import calculate_net_worth, spending_by_category

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/net-worth", response_model=NetWorthResponse)
def get_net_worth(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return NetWorthResponse(net_worth=calculate_net_worth(db, current_user.id))


@router.get("/spending-by-category", response_model=list[CategorySpending])
def get_spending_by_category(
    date_from: dt.date | None = None,
    date_to: dt.date | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = dt.date.today()
    date_from = date_from or today.replace(day=1)  # default: this month
    date_to = date_to or today
    if date_from > date_to:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "date_from is after date_to")
    return spending_by_category(db, current_user.id, date_from, date_to)
