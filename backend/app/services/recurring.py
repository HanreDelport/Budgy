import calendar
import datetime as dt
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import RecurringTemplate, Transaction


def occurrence(year: int, month: int, day: int) -> dt.date:
    """Short months clamp to their last day (31 -> 28 Feb)."""
    return dt.date(year, month, min(day, calendar.monthrange(year, month)[1]))


def next_occurrence(current: dt.date, day: int) -> dt.date:
    if current.month == 12:
        year, month = (current.year + 1, 1) 
    else:
        year, month = (current.year, current.month + 1)
        
    return occurrence(year, month, day)


def first_occurrence(on_or_after: dt.date, day: int) -> dt.date:
    candidate = occurrence(on_or_after.year, on_or_after.month, day)
    return candidate if candidate >= on_or_after else next_occurrence(candidate, day)


def reschedule(template: RecurringTemplate) -> None:
    """After an edit or resume: never schedule in the past or repeat a month."""
    earliest = max(dt.date.today(), template.start_date)
    due = template.next_due_date
    candidate = occurrence(due.year, due.month, template.day_of_month)
    if candidate < earliest:
        candidate = first_occurrence(earliest, template.day_of_month)
    template.next_due_date = candidate


def generate_due(db: Session, user_id: uuid.UUID) -> int:
    """Creates every occurrence due today or earlier. The caller commits."""
    today = dt.date.today()
    # FOR UPDATE makes two simultaneous calls take turns, so nothing is created twice
    templates = db.scalars(
        select(RecurringTemplate)
        .where(
            RecurringTemplate.user_id == user_id,
            RecurringTemplate.active.is_(True),
            RecurringTemplate.next_due_date <= today,
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    ).all()

    created = 0
    for t in templates:
        while t.next_due_date <= today and (t.end_date is None or t.next_due_date <= t.end_date):
            exists = db.scalar(
                select(Transaction.id).where(
                    Transaction.recurring_template_id == t.id,
                    Transaction.date == t.next_due_date,
                )
            )
            if exists is None:
                db.add(
                    Transaction(
                        user_id=user_id,
                        account_id=t.account_id,
                        category_id=t.category_id,
                        amount=t.amount,
                        type=t.type,
                        date=t.next_due_date,
                        note=t.note,
                        recurring_template_id=t.id,
                    )
                )
                created += 1
            t.next_due_date = next_occurrence(t.next_due_date, t.day_of_month)
    db.flush()
    return created