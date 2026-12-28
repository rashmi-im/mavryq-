import logging
from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

logger = logging.getLogger("app.api.manager")

from app.api.deps import get_current_user, require_manager
from app.core.config import settings
from app.core.sanitizer import sanitize_input
from app.database import get_db
from app.models.daily_update import DailyUpdate, DailyUpdateStatus
from app.models.notification import NotificationType
from app.models.role import RoleName
from app.models.task import Task, TaskStatus
from app.models.task_comment import TaskComment
from app.models.task_submission import TaskSubmission
from app.models.user import User
from app.services.email import (
    send_daily_update_reviewed_email,
    send_task_assigned_confirmation_email,
    send_task_assigned_email,
)
from app.services.notification_service import create_user_notification
from app.services.reminder_service import (
    run_batch_deadline_reminders,
    send_task_deadline_reminder,
)



from app.schemas.daily_update import (
    DailyUpdateRead,
    DailyUpdateReview,
    DailyUpdateSummary,
)
from app.schemas.manager import (
    BlockerEntry,
    EmployeeRosterEntry,
    EmployeeStatusUpdate,
    FallingBehindEntry,
    ManagerAnalytics,
    ManagerOverview,
    OverdueTaskEntry,
    WorkloadEntry,
)
from app.schemas.submission import TaskSubmissionRead
from app.schemas.task import TaskCreate, TaskRead
from app.schemas.task_comment import TaskCommentCreate, TaskCommentRead, TaskRejectRequest

router = APIRouter(prefix="/manager", tags=["manager"], dependencies=[Depends(require_manager)])


def _all_employees(db: Session) -> list[User]:
    stmt = (
        select(User)
        .join(User.role)
        .where(User.role.has(name=RoleName.EMPLOYEE))
        .options(selectinload(User.employee_profile))
    )
    return list(db.scalars(stmt).all())


def _all_tasks(db: Session) -> list[Task]:
    stmt = select(Task).options(selectinload(Task.assignee))
    return list(db.scalars(stmt).all())


@router.get("/overview", response_model=ManagerOverview)
def overview(db: Session = Depends(get_db)) -> ManagerOverview:
    employees = _all_employees(db)
    tasks = _all_tasks(db)

    completed = sum(1 for t in tasks if t.status == TaskStatus.COMPLETED)
    pending = sum(1 for t in tasks if t.status == TaskStatus.PENDING)
    in_progress = sum(1 for t in tasks if t.status == TaskStatus.IN_PROGRESS)
    overdue = sum(1 for t in tasks if t.is_overdue)

    return ManagerOverview(
        total_employees=len(employees),
        total_tasks=len(tasks),
        completed_tasks=completed,
        pending_tasks=pending,
        in_progress_tasks=in_progress,
        overdue_tasks=overdue,
        team_completion_rate=round((completed / len(tasks) * 100), 1) if tasks else 0.0,
    )


@router.get("/employees", response_model=list[EmployeeRosterEntry])
def employee_roster(db: Session = Depends(get_db)) -> list[EmployeeRosterEntry]:
    employees = _all_employees(db)
    tasks = _all_tasks(db)

    entries: list[EmployeeRosterEntry] = []
    for emp in employees:
        emp_tasks = [t for t in tasks if t.assignee_id == emp.id]
        total = len(emp_tasks)
        completed = sum(1 for t in emp_tasks if t.status == TaskStatus.COMPLETED)
        pending = sum(1 for t in emp_tasks if t.status == TaskStatus.PENDING)
        in_progress = sum(1 for t in emp_tasks if t.status == TaskStatus.IN_PROGRESS)
        overdue = sum(1 for t in emp_tasks if t.is_overdue)

        entries.append(
            EmployeeRosterEntry(
                id=emp.id,
                full_name=emp.full_name,
                email=emp.email,
                department=emp.employee_profile.department if emp.employee_profile else None,
                job_title=emp.employee_profile.job_title if emp.employee_profile else None,
                is_active=emp.is_active,
                total_tasks=total,
                completed_tasks=completed,
                pending_tasks=pending,
                in_progress_tasks=in_progress,
                overdue_tasks=overdue,
                completion_rate=round((completed / total * 100), 1) if total else 0.0,
            )
        )
    return entries


@router.patch("/employees/{employee_id}/status", response_model=EmployeeRosterEntry)
def update_employee_status(
    employee_id: int,
    payload: EmployeeStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EmployeeRosterEntry:
    """
    Manager deactivates or reactivates an employee.
    - Deactivating revokes login & access immediately.
    - All historical tasks, submissions, daily logs, and metrics remain preserved.
    """
    if current_user.id == employee_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot deactivate your own manager account.",
        )

    user = db.get(User, employee_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

    if user.role.name != RoleName.EMPLOYEE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only employee accounts can be deactivated from the employee roster.",
        )

    user.is_active = payload.is_active
    db.commit()
    db.refresh(user)

    # Compute stats for response
    tasks = [t for t in _all_tasks(db) if t.assignee_id == user.id]
    total = len(tasks)
    completed = sum(1 for t in tasks if t.status == TaskStatus.COMPLETED)
    pending = sum(1 for t in tasks if t.status == TaskStatus.PENDING)
    in_progress = sum(1 for t in tasks if t.status == TaskStatus.IN_PROGRESS)
    overdue = sum(1 for t in tasks if t.is_overdue)

    return EmployeeRosterEntry(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        department=user.employee_profile.department if user.employee_profile else None,
        job_title=user.employee_profile.job_title if user.employee_profile else None,
        is_active=user.is_active,
        total_tasks=total,
        completed_tasks=completed,
        pending_tasks=pending,
        in_progress_tasks=in_progress,
        overdue_tasks=overdue,
        completion_rate=round((completed / total * 100), 1) if total else 0.0,
    )


@router.get("/tasks", response_model=list[TaskRead])
def team_tasks(
    employee_id: int | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    due_before: date | None = Query(default=None),
    due_after: date | None = Query(default=None),
    overdue_only: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> list[TaskRead]:
    stmt = select(Task).options(selectinload(Task.assignee), selectinload(Task.submissions))

    if employee_id is not None:
        stmt = stmt.where(Task.assignee_id == employee_id)
    if status_filter is not None:
        stmt = stmt.where(Task.status == status_filter)
    if priority is not None:
        stmt = stmt.where(Task.priority == priority)
    if due_before is not None:
        stmt = stmt.where(Task.due_date <= due_before)
    if due_after is not None:
        stmt = stmt.where(Task.due_date >= due_after)

    tasks = list(db.scalars(stmt).all())
    if overdue_only:
        tasks = [t for t in tasks if t.is_overdue]

    return [TaskRead.from_model(t) for t in tasks]


@router.post("/tasks", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskRead:
    """
    Manager-only task creation (router-level `require_manager` already gates
    this whole router, so an employee bearer token 403s before this body
    ever runs). `created_by_id` always comes from the authenticated
    manager — the request body has no such field, so there's nothing to
    trust or ignore from the client on that front.
    """
    assignee = db.get(User, payload.assignee_id)
    if assignee is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
    if not assignee.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot assign new tasks to a deactivated/former employee.",
        )
    if assignee.role.name != RoleName.EMPLOYEE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tasks can only be assigned to an employee, not a manager.",
        )

    task = Task(
        title=payload.title,
        description=payload.description,
        priority=payload.priority,
        status=payload.status,
        assigned_date=payload.assigned_date,
        due_date=payload.due_date,
        blocker_note=payload.blocker_note,
        assignee_id=assignee.id,
        created_by_id=current_user.id,
    )
    db.add(task)
    db.flush()

    # Trigger In-App Notification for the assigned employee
    create_user_notification(
        db=db,
        user_id=assignee.id,
        title="New Task Assigned",
        message=f"You have been assigned task: '{task.title}' (Priority: {task.priority.upper()}).",
        type=NotificationType.TASK_ASSIGNED,
        link_url="/tasks",
    )

    db.commit()
    db.refresh(task)

    # Dispatch rich Email with direct workspace task link to the employee
    due_str = task.due_date.strftime("%d %b %Y") if task.due_date else "No Due Date"
    try:
        email_sent = send_task_assigned_email(
            to_email=assignee.email,
            recipient_name=assignee.full_name,
            task_title=task.title,
            task_description=task.description,
            due_date_str=due_str,
            priority=task.priority,
            manager_name=current_user.full_name,
            task_link=f"{settings.frontend_url.rstrip('/')}/tasks",
        )
        logger.info("Task creation email dispatch status for task %s: %s", task.id, email_sent)
    except Exception as exc:
        logger.error("Failed to send task assignment email for task %s: %s", task.id, exc)

    # Send confirmation copy with due date to the manager who assigned the task
    if current_user.email and current_user.email.strip().lower() != assignee.email.strip().lower():
        try:
            mgr_email_sent = send_task_assigned_confirmation_email(
                to_email=current_user.email,
                manager_name=current_user.full_name,
                assignee_name=assignee.full_name,
                assignee_email=assignee.email,
                task_title=task.title,
                task_description=task.description,
                due_date_str=due_str,
                priority=task.priority,
                task_link=f"{settings.frontend_url.rstrip('/')}/manager/tasks",
            )
            logger.info("Manager task assignment confirmation email status for task %s: %s", task.id, mgr_email_sent)
        except Exception as exc:
            logger.error("Failed to send manager confirmation email for task %s: %s", task.id, exc)

    return TaskRead.from_model(task)




@router.get("/analytics", response_model=ManagerAnalytics)
def analytics(db: Session = Depends(get_db)) -> ManagerAnalytics:
    employees = _all_employees(db)
    tasks = _all_tasks(db)
    today = date.today()

    # Falling behind: employees ranked by their current overdue task count.
    falling_behind: list[FallingBehindEntry] = []
    for emp in employees:
        overdue_count = sum(1 for t in tasks if t.assignee_id == emp.id and t.is_overdue)
        if overdue_count > 0:
            falling_behind.append(
                FallingBehindEntry(
                    employee_id=emp.id, employee_name=emp.full_name, overdue_count=overdue_count
                )
            )
    falling_behind.sort(key=lambda e: e.overdue_count, reverse=True)

    # Frequently delayed: currently-overdue tasks, worst-overdue first. This
    # is a live snapshot, not a historical delay-frequency count — there's
    # no event log yet to track how many times a task slipped its date.
    delayed: list[OverdueTaskEntry] = []
    for t in tasks:
        if t.is_overdue and t.due_date is not None:
            delayed.append(
                OverdueTaskEntry(
                    task_id=t.id,
                    title=t.title,
                    employee_name=t.assignee.full_name,
                    due_date=t.due_date.isoformat(),
                    days_overdue=(today - t.due_date).days,
                    priority=t.priority,
                )
            )
    delayed.sort(key=lambda e: e.days_overdue, reverse=True)

    # Workload: open (pending + in_progress) task count per employee,
    # flagged against the team average.
    open_counts = {
        emp.id: sum(
            1
            for t in tasks
            if t.assignee_id == emp.id and t.status in (TaskStatus.PENDING, TaskStatus.IN_PROGRESS)
        )
        for emp in employees
    }
    team_avg = sum(open_counts.values()) / len(open_counts) if open_counts else 0.0
    workload = [
        WorkloadEntry(
            employee_id=emp.id,
            employee_name=emp.full_name,
            open_task_count=open_counts[emp.id],
            above_team_average=open_counts[emp.id] > team_avg,
        )
        for emp in employees
    ]
    workload.sort(key=lambda e: e.open_task_count, reverse=True)

    # Blockers: tasks with a non-empty blocker note, most recently updated
    # first.
    blockers = [
        BlockerEntry(
            task_id=t.id, title=t.title, employee_name=t.assignee.full_name, blocker_note=t.blocker_note
        )
        for t in sorted(tasks, key=lambda t: t.updated_at, reverse=True)
        if t.blocker_note
    ]

    completed = sum(1 for t in tasks if t.status == TaskStatus.COMPLETED)
    overall_rate = round((completed / len(tasks) * 100), 1) if tasks else 0.0

    return ManagerAnalytics(
        falling_behind=falling_behind,
        frequently_delayed=delayed,
        workload=workload,
        blockers=blockers,
        overall_completion_rate=overall_rate,
        total_tasks=len(tasks),
    )


@router.get("/submissions/recent", response_model=list[TaskSubmissionRead])
def recent_submissions(
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
) -> list[TaskSubmissionRead]:
    """
    Most recent "submit completed work" events across the whole team, most
    recent first. Each row is a real TaskSubmission (see
    models/task_submission.py) — not inferred from task.updated_at — so
    this reflects actual submit actions, including resubmissions.
    """
    stmt = (
        select(TaskSubmission)
        .options(selectinload(TaskSubmission.task), selectinload(TaskSubmission.submitted_by))
        .order_by(TaskSubmission.submitted_at.desc())
        .limit(limit)
    )
    submissions = db.scalars(stmt).all()
    return [TaskSubmissionRead.from_model(s) for s in submissions]


@router.get("/reports", response_model=ManagerOverview)
def reports(db: Session = Depends(get_db)) -> ManagerOverview:
    """
    Reports section reuses the same team-level rollup as the overview.
    Kept as its own endpoint (rather than having the frontend just re-call
    /manager/overview) so report-specific fields can be added later without
    changing the dashboard-overview contract.
    """
    return overview(db)


# ---------------------------------------------------------------------------
# Manager: Daily Work Updates Review & Approvals
# ---------------------------------------------------------------------------


@router.get("/daily-updates", response_model=list[DailyUpdateRead])
def list_team_daily_updates(
    employee_id: int | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    date_filter: date | None = Query(default=None, alias="date"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[DailyUpdateRead]:
    """
    Manager view of team daily work logs with optional filters
    (by employee, status, or date range).
    """
    stmt = (
        select(DailyUpdate)
        .options(
            selectinload(DailyUpdate.user),
            selectinload(DailyUpdate.task),
            selectinload(DailyUpdate.reviewed_by),
        )
    )

    if employee_id is not None:
        stmt = stmt.where(DailyUpdate.user_id == employee_id)
    if status_filter is not None:
        stmt = stmt.where(DailyUpdate.status == status_filter)
    if date_filter is not None:
        stmt = stmt.where(DailyUpdate.date == date_filter)
    if start_date is not None:
        stmt = stmt.where(DailyUpdate.date >= start_date)
    if end_date is not None:
        stmt = stmt.where(DailyUpdate.date <= end_date)

    stmt = stmt.order_by(DailyUpdate.date.desc(), DailyUpdate.created_at.desc())
    records = db.scalars(stmt).all()
    return [DailyUpdateRead.from_model(r) for r in records]


@router.get("/daily-updates/summary", response_model=DailyUpdateSummary)
def team_daily_updates_summary(db: Session = Depends(get_db)) -> DailyUpdateSummary:
    """Team-wide count of pending, approved, and rejected daily work logs."""
    records = db.scalars(select(DailyUpdate)).all()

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


@router.post("/daily-updates/{update_id}/review", response_model=DailyUpdateRead)
def review_daily_update(
    update_id: int,
    payload: DailyUpdateReview,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DailyUpdateRead:
    """
    Manager approves or rejects an employee's daily update.
    If rejected, `manager_feedback` specifies what needs to be fixed.
    """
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
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daily update not found.",
        )

    record.status = payload.status
    record.manager_feedback = payload.manager_feedback
    record.reviewed_by_id = current_user.id
    record.reviewed_at = datetime.now(timezone.utc)

    # Trigger In-App + Email Notification for employee
    if payload.status == DailyUpdateStatus.APPROVED:
        create_user_notification(
            db=db,
            user_id=record.user_id,
            title="Daily Work Log Approved",
            message=f"Your work log for {record.date.isoformat()} was approved by {current_user.full_name}."
            + (f" Remark: “{payload.manager_feedback}”" if payload.manager_feedback else ""),
            type=NotificationType.UPDATE_APPROVED,
            link_url="/daily-updates",
        )
    elif payload.status == DailyUpdateStatus.REJECTED:
        create_user_notification(
            db=db,
            user_id=record.user_id,
            title="Daily Work Log Needs Revision",
            message=f"Your work log for {record.date.isoformat()} was rejected by {current_user.full_name}: “{payload.manager_feedback}”. Please update and resubmit.",
            type=NotificationType.UPDATE_REJECTED,
            link_url="/daily-updates",
        )

    if record.user and record.user.email:
        try:
            send_daily_update_reviewed_email(
                to_email=record.user.email,
                recipient_name=record.user.full_name,
                log_date_str=record.date.strftime("%d %b %Y"),
                status=payload.status,
                manager_name=current_user.full_name,
                manager_feedback=payload.manager_feedback,
            )
        except Exception as exc:
            logger.error("Failed to send daily update review email to %s: %s", record.user.email, exc)

    db.commit()
    db.refresh(record)
    return DailyUpdateRead.from_model(record)


# ---------------------------------------------------------------------------
# Manager: Task Deadline Reminders
# ---------------------------------------------------------------------------


@router.post("/tasks/{task_id}/remind")
def trigger_task_deadline_reminder(
    task_id: int,
    db: Session = Depends(get_db),
) -> dict:
    """
    Manager manually triggers a deadline reminder for a specific task.
    Sends in-app notifications and SMTP emails to BOTH the assigned employee and manager.
    """
    res = send_task_deadline_reminder(db=db, task_id=task_id, is_manual=True)
    if not res.get("success"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=res.get("message", "Could not send reminder."),
        )
    return res


@router.post("/tasks/reminders/batch")
def trigger_batch_deadline_reminders(
    db: Session = Depends(get_db),
) -> dict:
    """
    Batch scan for overdue or approaching task deadlines (today/tomorrow).
    Sends in-app alerts and emails to both parties.
    """
    return run_batch_deadline_reminders(db=db)


# ---------------------------------------------------------------------------
# Manager: Task Discussions & Revision Requests (Reject Work)
# ---------------------------------------------------------------------------


@router.get("/tasks/{task_id}/comments", response_model=list[TaskCommentRead])
def list_task_comments(
    task_id: int,
    db: Session = Depends(get_db),
) -> list[TaskCommentRead]:
    """Manager views all discussion comments on a specific task."""
    stmt = (
        select(TaskComment)
        .where(TaskComment.task_id == task_id)
        .options(selectinload(TaskComment.user).selectinload(User.role))
        .order_by(TaskComment.created_at.asc())
    )
    comments = db.scalars(stmt).all()
    return [TaskCommentRead.from_model(c) for c in comments]


@router.post("/tasks/{task_id}/comments", response_model=TaskCommentRead, status_code=status.HTTP_201_CREATED)
def post_manager_task_comment(
    task_id: int,
    payload: TaskCommentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskCommentRead:
    """
    Manager posts a instruction / reply / comment on a task.
    Alerts the assigned employee with an in-app notification.
    """
    task = db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    clean_message = sanitize_input(payload.message) or ""
    comment = TaskComment(
        task_id=task.id,
        user_id=current_user.id,
        message=clean_message,
        is_manager=True,
    )
    db.add(comment)

    # Trigger in-app notification to the assigned employee
    create_user_notification(
        db=db,
        user_id=task.assignee_id,
        title=f"💬 Manager Note on Task: '{task.title}'",
        message=f"{current_user.full_name}: “{clean_message[:120]}{'…' if len(clean_message) > 120 else ''}”",
        type=NotificationType.TASK_COMMENT,
        link_url="/tasks",
    )

    db.commit()
    db.refresh(comment)

    stmt = select(TaskComment).where(TaskComment.id == comment.id).options(selectinload(TaskComment.user).selectinload(User.role))
    comment = db.scalar(stmt)
    return TaskCommentRead.from_model(comment)


@router.post("/tasks/{task_id}/reject", response_model=TaskRead)
def reject_task_work(
    task_id: int,
    payload: TaskRejectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskRead:
    """
    Manager rejects submitted work / requests revision on a task.
    Sets status back to `in_progress`, records a manager comment explaining what to fix,
    and dispatches an urgent revision alert to the employee.
    """
    stmt = (
        select(Task)
        .where(Task.id == task_id)
        .options(selectinload(Task.assignee), selectinload(Task.submissions), selectinload(Task.comments))
    )
    task = db.scalar(stmt)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    # Flip status back to in_progress for rework
    task.status = TaskStatus.IN_PROGRESS

    clean_feedback = sanitize_input(payload.feedback) or ""

    # Add discussion comment
    rejection_msg = f"⚠️ [REVISION REQUESTED]: {clean_feedback}"
    comment = TaskComment(
        task_id=task.id,
        user_id=current_user.id,
        message=rejection_msg,
        is_manager=True,
    )
    db.add(comment)

    # Trigger urgent notification to employee
    create_user_notification(
        db=db,
        user_id=task.assignee_id,
        title=f"⚠️ Work Revision Requested: '{task.title}'",
        message=f"Manager {current_user.full_name} requested revisions on '{task.title}': “{clean_feedback}”. Please review and resubmit.",
        type=NotificationType.TASK_REVISION_REQUESTED,
        link_url="/tasks",
    )

    db.commit()
    db.refresh(task)
    return TaskRead.from_model(task)





