from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.notification import Notification, NotificationType
from app.models.role import Role, RoleName
from app.models.user import User


def create_user_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    type: str = NotificationType.GENERAL,
    link_url: str | None = None,
) -> Notification:
    """Creates an in-app notification for a specific user."""
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        type=type,
        link_url=link_url,
        is_read=False,
    )
    db.add(notif)
    return notif


def notify_all_managers(
    db: Session,
    title: str,
    message: str,
    type: str = NotificationType.GENERAL,
    link_url: str | None = None,
) -> list[Notification]:
    """Creates an in-app notification for all active managers in the system."""
    manager_role = db.scalar(select(Role).where(Role.name == RoleName.MANAGER))
    if not manager_role:
        return []

    managers = db.scalars(
        select(User).where(User.role_id == manager_role.id, User.is_active.is_(True))
    ).all()

    notifications: list[Notification] = []
    for mgr in managers:
        notif = Notification(
            user_id=mgr.id,
            title=title,
            message=message,
            type=type,
            link_url=link_url,
            is_read=False,
        )
        db.add(notif)
        notifications.append(notif)

    return notifications
