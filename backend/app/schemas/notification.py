from __future__ import annotations

from datetime import datetime
# pyrefly: ignore [missing-import]
from pydantic import BaseModel, ConfigDict


class NotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    message: str
    type: str
    link_url: str | None = None
    is_read: bool
    created_at: datetime


class NotificationUnreadCount(BaseModel):
    unread_count: int


class NotificationCreate(BaseModel):
    user_id: int
    title: str
    message: str
    type: str = "general"
    link_url: str | None = None
