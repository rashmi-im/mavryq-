from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, Field

from app.models.task_comment import TaskComment


class TaskCommentCreate(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000, description="Discussion message or blocker note.")
    is_blocker: bool = Field(default=False, description="Whether this comment flags an active blocker on the task.")


class TaskRejectRequest(BaseModel):
    feedback: str = Field(..., min_length=1, max_length=2000, description="Reason for requesting revision / rejecting work.")


class TaskCommentRead(BaseModel):
    id: int
    task_id: int
    user_id: int
    user_name: str
    user_role: str
    message: str
    is_manager: bool
    created_at: datetime

    @classmethod
    def from_model(cls, comment: TaskComment) -> TaskCommentRead:
        user_name = comment.user.full_name if comment.user else "User"
        user_role = comment.user.role.name if (comment.user and comment.user.role) else ("manager" if comment.is_manager else "employee")
        return cls(
            id=comment.id,
            task_id=comment.task_id,
            user_id=comment.user_id,
            user_name=user_name,
            user_role=user_role,
            message=comment.message,
            is_manager=comment.is_manager,
            created_at=comment.created_at,
        )
