from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.notification import Notification, NotificationType
from app.models.task import Task, TaskStatus
from app.services.email import send_deadline_reminder_email
from app.services.notification_service import create_user_notification

logger = logging.getLogger("app.services.reminders")


def _already_notified_recently(db: Session, user_id: int, title: str) -> bool:
    """Checks if a notification with this title was already dispatched in the last 18 hours."""
    since = datetime.now(timezone.utc) - timedelta(hours=18)
    stmt = (
        select(Notification)
        .where(
            Notification.user_id == user_id,
            Notification.title == title,
            Notification.created_at >= since,
        )
    )
    return db.scalar(stmt) is not None


def send_task_deadline_reminder(
    db: Session,
    task_id: int,
    is_manual: bool = True,
) -> dict:
    """
    Dispatches in-app notifications and SMTP emails for a task's deadline
    to BOTH the assigned employee and the manager.
    Supports stages: In 2 Days, Tomorrow (1 Day), Today, and Overdue.
    """
    stmt = (
        select(Task)
        .where(Task.id == task_id)
        .options(selectinload(Task.assignee), selectinload(Task.created_by))
    )
    task = db.scalar(stmt)
    if not task:
        return {"success": False, "message": "Task not found."}

    if task.status == TaskStatus.COMPLETED:
        return {"success": False, "message": "Task is already completed."}

    today = date.today()
    if not task.due_date:
        return {"success": False, "message": "Task has no due date set."}

    days_left = (task.due_date - today).days
    due_str = task.due_date.strftime("%d %b %Y")
    is_overdue = days_left < 0

    employee = task.assignee
    manager = task.created_by

    # Determine stage & title
    if is_overdue:
        stage_label = f"Overdue by {abs(days_left)} days"
        emp_notif_title = f"🚨 Task Overdue: '{task.title}'"
        emp_notif_msg = f"Your task '{task.title}' was due on {due_str} ({abs(days_left)} days overdue). Please submit progress."
        mgr_notif_title = f"🚨 Employee Task Overdue: '{task.title}'"
        mgr_notif_msg = f"{employee.full_name}'s task '{task.title}' was due on {due_str} and is overdue."
        notif_type = NotificationType.TASK_OVERDUE
    elif days_left == 0:
        stage_label = "Due Today"
        emp_notif_title = f"🚨 Task Due Today: '{task.title}'"
        emp_notif_msg = f"Task '{task.title}' is due TODAY ({due_str})! Please complete and submit your work."
        mgr_notif_title = f"⚠️ Task Due Today: '{task.title}'"
        mgr_notif_msg = f"{employee.full_name}'s task '{task.title}' is due today ({due_str})."
        notif_type = NotificationType.TASK_DEADLINE
    elif days_left == 1:
        stage_label = "Due Tomorrow (1 Day Left)"
        emp_notif_title = f"⚠️ Task Due Tomorrow: '{task.title}'"
        emp_notif_msg = f"Urgent reminder: Task '{task.title}' is due tomorrow ({due_str})."
        mgr_notif_title = f"⚠️ Task Due Tomorrow: '{task.title}'"
        mgr_notif_msg = f"{employee.full_name}'s task '{task.title}' is due tomorrow ({due_str})."
        notif_type = NotificationType.TASK_DEADLINE
    elif days_left == 2:
        stage_label = "Due in 2 Days"
        emp_notif_title = f"⏳ Task Deadline in 2 Days: '{task.title}'"
        emp_notif_msg = f"Reminder: Task '{task.title}' is due in 2 days ({due_str}). Please plan your progress."
        mgr_notif_title = f"⏳ Task Due in 2 Days: '{task.title}'"
        mgr_notif_msg = f"{employee.full_name}'s task '{task.title}' is due in 2 days ({due_str})."
        notif_type = NotificationType.TASK_DEADLINE
    else:
        stage_label = f"Due in {days_left} Days"
        emp_notif_title = f"⏳ Task Deadline Reminder: '{task.title}'"
        emp_notif_msg = f"Task '{task.title}' is due on {due_str}."
        mgr_notif_title = f"⏳ Task Deadline Reminder: '{task.title}'"
        mgr_notif_msg = f"{employee.full_name}'s task '{task.title}' is due on {due_str}."
        notif_type = NotificationType.TASK_DEADLINE

    # Deduplication for automated background runs (skip if notified in last 18h)
    if not is_manual and _already_notified_recently(db, employee.id, emp_notif_title):
        return {"success": True, "skipped": True, "reason": "Already notified recently."}

    # 1. In-App Notification -> Employee
    create_user_notification(
        db=db,
        user_id=employee.id,
        title=emp_notif_title,
        message=emp_notif_msg,
        type=notif_type,
        link_url="/tasks",
    )

    # 2. In-App Notification -> Manager
    create_user_notification(
        db=db,
        user_id=manager.id,
        title=mgr_notif_title,
        message=mgr_notif_msg,
        type=notif_type,
        link_url="/manager/tasks",
    )

    db.commit()

    # 3. Email -> Employee
    send_deadline_reminder_email(
        to_email=employee.email,
        recipient_name=employee.full_name,
        task_title=task.title,
        due_date_str=f"{due_str} ({stage_label})",
        priority=task.priority,
        is_overdue=is_overdue,
        is_manager=False,
        other_party_name=manager.full_name,
    )

    # 4. Email -> Manager
    send_deadline_reminder_email(
        to_email=manager.email,
        recipient_name=manager.full_name,
        task_title=task.title,
        due_date_str=f"{due_str} ({stage_label})",
        priority=task.priority,
        is_overdue=is_overdue,
        is_manager=True,
        other_party_name=employee.full_name,
    )

    return {
        "success": True,
        "message": f"Deadline reminder ({stage_label}) sent to {employee.full_name} and {manager.full_name}.",
        "task_id": task.id,
        "task_title": task.title,
        "days_left": days_left,
        "is_overdue": is_overdue,
    }


def run_batch_deadline_reminders(db: Session) -> dict:
    """
    Automated scan for tasks that are overdue, due today, in 1 day, or in 2 days.
    Dispatches deadline alerts to both employee and manager automatically.
    """
    today = date.today()
    max_target_date = today + timedelta(days=2)

    stmt = (
        select(Task)
        .where(
            Task.status.in_([TaskStatus.PENDING, TaskStatus.IN_PROGRESS]),
            Task.due_date.is_not(None),
            Task.due_date <= max_target_date,
        )
        .options(selectinload(Task.assignee), selectinload(Task.created_by))
    )
    tasks = db.scalars(stmt).all()

    reminded_count = 0
    for t in tasks:
        res = send_task_deadline_reminder(db=db, task_id=t.id, is_manual=False)
        if res.get("success") and not res.get("skipped"):
            reminded_count += 1

    return {
        "scanned_tasks": len(tasks),
        "reminders_sent": reminded_count,
    }

