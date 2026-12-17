import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import RecurringTemplate, User
from app.routers.transactions import _validate_refs
from app.schemas.recurring import (
    GenerateDueResponse,
    RecurringCreate,
    RecurringDetailsUpdate,
    RecurringResponse,
)
from app.services.recurring import first_occurrence, generate_due, reschedule

router = APIRouter(prefix="/recurring", tags=["recurring"])


def _get_owned_template(db: Session, user: User, template_id: uuid.UUID) -> RecurringTemplate:
    template = db.scalar(
        select(RecurringTemplate).where(
            RecurringTemplate.id == template_id, RecurringTemplate.user_id == user.id
        )
    )
    if template is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recurring template not found")
    return template


@router.post("", response_model=RecurringResponse, status_code=status.HTTP_201_CREATED)
def create_template(
    data: RecurringCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _validate_refs(db, current_user, data.account_id, data.category_id, data.type)
    template = RecurringTemplate(
        user_id=current_user.id,
        next_due_date=first_occurrence(data.start_date, data.day_of_month),
        **data.model_dump(),
    )
    db.add(template)
    db.flush()  # autoflush is off, so generate_due needs this to see it
    generate_due(db, current_user.id)
    db.commit()
    db.refresh(template)
    return template


@router.get("", response_model=list[RecurringResponse])
def list_templates(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return db.scalars(
        select(RecurringTemplate)
        .where(RecurringTemplate.user_id == current_user.id)
        .order_by(RecurringTemplate.next_due_date, RecurringTemplate.created_at)
    ).all()


@router.post("/generate-due", response_model=GenerateDueResponse)
def generate_due_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    created = generate_due(db, current_user.id)
    db.commit()
    return GenerateDueResponse(created=created)


@router.put("/{template_id}/details", response_model=RecurringResponse)
def update_template_details(
    template_id: uuid.UUID,
    data: RecurringDetailsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    generate_due(db, current_user.id)  # anything already due uses the old values
    template = _get_owned_template(db, current_user, template_id)
    _validate_refs(db, current_user, data.account_id, data.category_id, data.type)
    if data.end_date is not None and data.end_date < template.start_date:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, "End date can't be before the start date"
        )
    for field, value in data.model_dump().items():
        setattr(template, field, value)
    if template.active:
        reschedule(template)
        db.flush()
        generate_due(db, current_user.id)  # the new day may be today
    db.commit()
    db.refresh(template)
    return template


@router.post("/{template_id}/pause", response_model=RecurringResponse)
def pause_template(
    template_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    generate_due(db, current_user.id)  # don't lose anything already due
    template = _get_owned_template(db, current_user, template_id)
    template.active = False
    db.commit()
    db.refresh(template)
    return template


@router.post("/{template_id}/resume", response_model=RecurringResponse)
def resume_template(
    template_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    template = _get_owned_template(db, current_user, template_id)
    if not template.active:
        template.active = True
        reschedule(template)  # skips the paused period
        db.flush()
        generate_due(db, current_user.id)
        db.commit()
        db.refresh(template)
    return template


@router.delete("/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_template(
    template_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    template = _get_owned_template(db, current_user, template_id)
    db.delete(template)  # MySQL sets recurring_template_id to NULL on its transactions
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)