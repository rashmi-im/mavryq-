from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.database import get_db
from app.core.sanitizer import sanitize_input
from app.models.notification import NotificationType
from app.models.task import Task, TaskStatus
from app.models.task_comment import TaskComment
from app.models.task_submission import TaskSubmission
from app.models.user import User
from app.services.notification_service import notify_all_managers
from app.schemas.submission import TaskSubmissionCreate
from app.schemas.task import TaskRead, TaskStatusUpdate, TaskSummary
from app.schemas.task_comment import TaskCommentCreate, TaskCommentRead

from app.models.role import Role, RoleName
from app.services.email import send_task_completed_email

router = APIRouter(prefix="/tasks", tags=["tasks"])


def _notify_managers_task_completed(
    db: Session,
    employee_name: str,
    task_title: str,
    notes: str | None = None,
    has_attachment: bool = False,
    assigned_by_id: int | None = None,
    due_date_str: str = "No Due Date",
) -> None:
    try:
        targets: list[User] = []
        if assigned_by_id:
            assigner = db.scalar(select(User).where(User.id == assigned_by_id, User.is_active.is_(True)))
            if assigner:
                targets.append(assigner)

        if not targets:
            manager_role = db.scalar(select(Role).where(Role.name == RoleName.MANAGER))
            if manager_role:
                targets = db.scalars(
                    select(User).where(User.role_id == manager_role.id, User.is_active.is_(True))
                ).all()

        for mgr in targets:
            if mgr.email:
                send_task_completed_email(
                    to_email=mgr.email,
                    manager_name=mgr.full_name,
                    employee_name=employee_name,
                    task_title=task_title,
                    submission_notes=notes,
                    has_attachment=has_attachment,
                    due_date_str=due_date_str,
                )
    except Exception as exc:
        print(f"⚠️ Failed to dispatch task completion email: {exc}")


def _get_own_task_or_404(task_id: int, current_user: User, db: Session) -> Task:
    stmt = (
        select(Task)
        .where(Task.id == task_id)
        .options(selectinload(Task.assignee), selectinload(Task.submissions))
    )
    task = db.scalar(stmt)
    if task is None or task.assignee_id != current_user.id:
        # 404, not 403 — don't reveal whether a task with this id exists for
        # someone else.
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    return task


@router.get("/me", response_model=list[TaskRead])
def list_my_tasks(
    status_filter: str | None = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[TaskRead]:
    stmt = (
        select(Task)
        .where(Task.assignee_id == current_user.id)
        .options(selectinload(Task.assignee), selectinload(Task.submissions))
    )
    if status_filter:
        stmt = stmt.where(Task.status == status_filter)
    stmt = stmt.order_by(Task.due_date.is_(None), Task.due_date.asc())
    tasks = db.scalars(stmt).all()
    return [TaskRead.from_model(t) for t in tasks]


@router.get("/me/summary", response_model=TaskSummary)
def my_task_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskSummary:
    tasks = db.scalars(select(Task).where(Task.assignee_id == current_user.id)).all()

    total = len(tasks)
    pending = sum(1 for t in tasks if t.status == TaskStatus.PENDING)
    in_progress = sum(1 for t in tasks if t.status == TaskStatus.IN_PROGRESS)
    completed = sum(1 for t in tasks if t.status == TaskStatus.COMPLETED)
    overdue = sum(1 for t in tasks if t.is_overdue)

    soon = date.today() + timedelta(days=7)
    upcoming = sum(
        1
        for t in tasks
        if t.due_date is not None
        and t.status != TaskStatus.COMPLETED
        and date.today() <= t.due_date <= soon
    )

    return TaskSummary(
        total=total,
        pending=pending,
        in_progress=in_progress,
        completed=completed,
        overdue=overdue,
        upcoming_7_days=upcoming,
        completion_rate=round((completed / total * 100), 1) if total else 0.0,
    )


@router.get("/me/recent-activity", response_model=list[TaskRead])
def my_recent_activity(
    limit: int = Query(default=5, ge=1, le=20),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[TaskRead]:
    """
    Most recently updated tasks for this employee. There's no separate
    audit-log table yet, so "activity" here means "tasks whose status or
    fields last changed most recently" (via updated_at) — not a full event
    history.
    """
    stmt = (
        select(Task)
        .where(Task.assignee_id == current_user.id)
        .options(selectinload(Task.assignee), selectinload(Task.submissions))
        .order_by(Task.updated_at.desc())
        .limit(limit)
    )
    tasks = db.scalars(stmt).all()
    return [TaskRead.from_model(t) for t in tasks]


@router.patch("/me/{task_id}/status", response_model=TaskRead)
def update_my_task_status(
    task_id: int,
    payload: TaskStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskRead:
    task = _get_own_task_or_404(task_id, current_user, db)
    old_status = task.status
    task.status = payload.status

    if payload.status == TaskStatus.COMPLETED and old_status != TaskStatus.COMPLETED:
        notify_all_managers(
            db=db,
            title="Task Marked Completed",
            message=f"{current_user.full_name} marked task '{task.title}' as completed.",
            type=NotificationType.TASK_SUBMITTED,
            link_url="/manager/tasks",
        )
        _notify_managers_task_completed(
            db=db,
            employee_name=current_user.full_name,
            task_title=task.title,
            assigned_by_id=task.created_by_id,
            due_date_str=task.due_date.strftime("%d %b %Y") if task.due_date else "No Due Date",
        )

    db.commit()
    db.refresh(task)
    return TaskRead.from_model(task)


@router.post("/me/{task_id}/submit", response_model=TaskRead)
def submit_my_task(
    task_id: int,
    payload: TaskSubmissionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskRead:
    """
    "Submit completed work" — distinct from a plain status update: it
    creates a TaskSubmission record (with optional notes, screenshot/image attachment,
    and deliverable proof link) and marks the task completed in the same step.
    """
    task = _get_own_task_or_404(task_id, current_user, db)

    clean_notes = sanitize_input(payload.notes)
    submission = TaskSubmission(
        task_id=task.id,
        submitted_by_id=current_user.id,
        notes=clean_notes,
        attachment_url=payload.attachment_url,
        proof_link=payload.proof_link,
    )
    db.add(submission)

    task.status = TaskStatus.COMPLETED

    # Trigger In-App Notification for managers
    notify_all_managers(
        db=db,
        title="Task Work Submitted",
        message=f"{current_user.full_name} completed and submitted task: '{task.title}'."
        + (" (with deliverable attachment)" if payload.attachment_url or payload.proof_link else ""),
        type=NotificationType.TASK_SUBMITTED,
        link_url="/manager/tasks",
    )
    _notify_managers_task_completed(
        db=db,
        employee_name=current_user.full_name,
        task_title=task.title,
        notes=clean_notes,
        has_attachment=bool(payload.attachment_url or payload.proof_link),
        assigned_by_id=task.created_by_id,
        due_date_str=task.due_date.strftime("%d %b %Y") if task.due_date else "No Due Date",
    )

    db.commit()
    db.refresh(task)
    return TaskRead.from_model(task)


@router.get("/me/{task_id}/comments", response_model=list[TaskCommentRead])
def list_my_task_comments(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[TaskCommentRead]:
    """Retrieve all discussion comments/replies for the employee's assigned task."""
    task = _get_own_task_or_404(task_id, current_user, db)
    stmt = (
        select(TaskComment)
        .where(TaskComment.task_id == task.id)
        .options(selectinload(TaskComment.user).selectinload(User.role))
        .order_by(TaskComment.created_at.asc())
    )
    comments = db.scalars(stmt).all()
    return [TaskCommentRead.from_model(c) for c in comments]


@router.post("/me/{task_id}/comments", response_model=TaskCommentRead, status_code=status.HTTP_201_CREATED)
def post_my_task_comment(
    task_id: int,
    payload: TaskCommentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskCommentRead:
    """
    Employee sends a message / blocker question / reply on their assigned task.
    Optionally sets `is_blocker=True` to flag an active blocker.
    Alerts managers with an in-app notification.
    """
    task = _get_own_task_or_404(task_id, current_user, db)

    clean_message = sanitize_input(payload.message) or ""

    comment = TaskComment(
        task_id=task.id,
        user_id=current_user.id,
        message=clean_message,
        is_manager=False,
    )
    db.add(comment)

    if payload.is_blocker:
        task.blocker_note = clean_message

    # Trigger In-App Notification for managers
    notif_title = f"✋ Task Blocker Reported: '{task.title}'" if payload.is_blocker else f"💬 Task Message from {current_user.full_name}"
    notify_all_managers(
        db=db,
        title=notif_title,
        message=f"{current_user.full_name} on task '{task.title}': “{clean_message[:120]}{'…' if len(clean_message) > 120 else ''}”",
        type=NotificationType.TASK_COMMENT,
        link_url="/manager/tasks",
    )

    db.commit()
    db.refresh(comment)

    # Eagerly load user and role
    stmt = select(TaskComment).where(TaskComment.id == comment.id).options(selectinload(TaskComment.user).selectinload(User.role))
    comment = db.scalar(stmt)
    return TaskCommentRead.from_model(comment)


