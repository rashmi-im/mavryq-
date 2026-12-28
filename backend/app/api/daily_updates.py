from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.database import get_db
from app.core.sanitizer import sanitize_input
from app.models.daily_update import DailyUpdate, DailyUpdateStatus
from app.models.notification import NotificationType
from app.models.user import User
from app.services.notification_service import notify_all_managers
from app.schemas.daily_update import (
    DailyUpdateCreate,
    DailyUpdateRead,
    DailyUpdateSummary,
    DailyUpdateUpdate,
)

from app.models.role import Role, RoleName
from app.models.task import Task
from app.services.email import send_daily_update_submitted_email

router = APIRouter(prefix="/daily-updates", tags=["daily-updates"])


def _notify_managers_via_email(
    db: Session,
    employee_name: str,
    log_date_str: str,
    work_description: str,
    task_id: int | None = None,
    has_attachment: bool = False,
) -> None:
    try:
        manager_role = db.scalar(select(Role).where(Role.name == RoleName.MANAGER))
        if not manager_role:
            return
        managers = db.scalars(
            select(User).where(User.role_id == manager_role.id, User.is_active.is_(True))
        ).all()

        task_title_str = None
        if task_id:
            t = db.scalar(select(Task).where(Task.id == task_id))
            if t:
                task_title_str = t.title

        for mgr in managers:
            if mgr.email:
                send_daily_update_submitted_email(
                    to_email=mgr.email,
                    manager_name=mgr.full_name,
                    employee_name=employee_name,
                    log_date_str=log_date_str,
                    work_description=work_description,
                    task_title=task_title_str,
                    has_attachment=has_attachment,
                )
    except Exception as exc:
        print(f"⚠️ Failed to dispatch manager email notification: {exc}")


def _get_own_daily_update_or_404(update_id: int, current_user: User, db: Session) -> DailyUpdate:
    stmt = (
        select(DailyUpdate)
        .where(DailyUpdate.id == update_id)
        .options(
            selectinload(DailyUpdate.user),
            selectinload(DailyUpdate.task),
            selectinload(DailyUpdate.reviewed_by),
        )
    )
    record = db.scalar(stmt)
    if record is None or record.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daily update not found.",
        )
    return record


@router.get("/me", response_model=list[DailyUpdateRead])
def list_my_daily_updates(
    status_filter: str | None = Query(default=None, alias="status"),
    task_id: int | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DailyUpdateRead]:
    """List all daily updates submitted by the currently authenticated employee."""
    stmt = (
        select(DailyUpdate)
        .where(DailyUpdate.user_id == current_user.id)
        .options(
            selectinload(DailyUpdate.user),
            selectinload(DailyUpdate.task),
            selectinload(DailyUpdate.reviewed_by),
        )
    )

    if status_filter:
        stmt = stmt.where(DailyUpdate.status == status_filter)
    if task_id is not None:
        stmt = stmt.where(DailyUpdate.task_id == task_id)
    if start_date:
        stmt = stmt.where(DailyUpdate.date >= start_date)
    if end_date:
        stmt = stmt.where(DailyUpdate.date <= end_date)

    stmt = stmt.order_by(DailyUpdate.date.desc(), DailyUpdate.created_at.desc())
    records = db.scalars(stmt).all()
    return [DailyUpdateRead.from_model(r) for r in records]


@router.get("/me/summary", response_model=DailyUpdateSummary)
def my_daily_updates_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DailyUpdateSummary:
    """Summary counts of daily updates for the current employee."""
    records = db.scalars(
        select(DailyUpdate).where(DailyUpdate.user_id == current_user.id)
    ).all()

    total = len(records)
    pending = sum(1 for r in records if r.status == DailyUpdateStatus.PENDING)
    approved = sum(1 for r in records if r.status == DailyUpdateStatus.APPROVED)
    rejected = sum(1 for r in records if r.status == DailyUpdateStatus.REJECTED)

    return DailyUpdateSummary(
        total=total,
        pending=pending,
        approved=approved,
        rejected=rejected,
    )


@router.post("/me", response_model=DailyUpdateRead, status_code=status.HTTP_201_CREATED)
def create_or_submit_daily_update(
    payload: DailyUpdateCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DailyUpdateRead:
    """
    Submit a daily work log for a chosen date (and optional assigned task,
    screenshot attachment, and proof link).
    """
    new_record = DailyUpdate(
        user_id=current_user.id,
        task_id=payload.task_id,
        date=payload.date,
        description=sanitize_input(payload.description) or "",
        hours_spent=payload.hours_spent,
        attachment_url=payload.attachment_url,
        proof_link=payload.proof_link,
        status=DailyUpdateStatus.PENDING,
    )
    db.add(new_record)
    db.flush()

    # Trigger notification for team managers (In-App + Email)
    notify_all_managers(
        db=db,
        title="Daily Work Log Submitted",
        message=f"{current_user.full_name} logged work for {payload.date.isoformat()}."
        + (" (with attachments)" if payload.attachment_url or payload.proof_link else ""),
        type=NotificationType.UPDATE_SUBMITTED,
        link_url="/manager/daily-updates",
    )
    _notify_managers_via_email(
        db=db,
        employee_name=current_user.full_name,
        log_date_str=payload.date.strftime("%d %b %Y"),
        work_description=new_record.description,
        task_id=payload.task_id,
        has_attachment=bool(payload.attachment_url or payload.proof_link),
    )

    db.commit()
    db.refresh(new_record)

    # Re-fetch with relationships loaded
    loaded = db.scalar(
        select(DailyUpdate)
        .where(DailyUpdate.id == new_record.id)
        .options(
            selectinload(DailyUpdate.user),
            selectinload(DailyUpdate.task),
            selectinload(DailyUpdate.reviewed_by),
        )
    )
    return DailyUpdateRead.from_model(loaded or new_record)


@router.put("/me/{update_id}", response_model=DailyUpdateRead)
def edit_and_resubmit_daily_update(
    update_id: int,
    payload: DailyUpdateUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DailyUpdateRead:
    """
    Edit and resubmit an existing daily update (e.g. after manager rejection).
    Flips status back to 'pending' for manager re-review.
    """
    record = _get_own_daily_update_or_404(update_id, current_user, db)

    if record.status == DailyUpdateStatus.APPROVED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Approved daily updates cannot be edited.",
        )

    record.description = sanitize_input(payload.description) or ""
    if payload.task_id is not None:
        record.task_id = payload.task_id
    if payload.hours_spent is not None:
        record.hours_spent = payload.hours_spent
    if payload.attachment_url is not None:
        record.attachment_url = payload.attachment_url
    if payload.proof_link is not None:
        record.proof_link = payload.proof_link
    record.status = DailyUpdateStatus.PENDING

    # Trigger notification for managers (In-App + Email)
    notify_all_managers(
        db=db,
        title="Daily Work Log Resubmitted",
        message=f"{current_user.full_name} resubmitted work for {record.date.isoformat()}.",
        type=NotificationType.UPDATE_SUBMITTED,
        link_url="/manager/daily-updates",
    )
    _notify_managers_via_email(
        db=db,
        employee_name=current_user.full_name,
        log_date_str=record.date.strftime("%d %b %Y"),
        work_description=record.description,
        task_id=record.task_id,
        has_attachment=bool(record.attachment_url or record.proof_link),
    )

    db.commit()
    db.refresh(record)
    return DailyUpdateRead.from_model(record)



