from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

if TYPE_CHECKING:
    from app.models.daily_update import DailyUpdate

DailyUpdateStatusLiteral = Literal["pending", "approved", "rejected"]


class DailyUpdateCreate(BaseModel):
    date: date
    task_id: int | None = None
    description: str = Field(min_length=1)
    hours_spent: float | None = Field(default=None, ge=0.1, le=24.0)
    attachment_url: str | None = None
    proof_link: str | None = None

    @field_validator("description")
    @classmethod
    def description_not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Work description cannot be blank.")
        return v


class DailyUpdateUpdate(BaseModel):
    task_id: int | None = None
    description: str = Field(min_length=1)
    hours_spent: float | None = Field(default=None, ge=0.1, le=24.0)
    attachment_url: str | None = None
    proof_link: str | None = None

    @field_validator("description")
    @classmethod
    def description_not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Work description cannot be blank.")
        return v


class DailyUpdateReview(BaseModel):
    status: Literal["approved", "rejected"]
    manager_feedback: str | None = None

    @field_validator("manager_feedback")
    @classmethod
    def validate_feedback_on_rejection(cls, v: str | None, info) -> str | None:
        # If rejecting, encourage or require feedback so employee knows what to fix
        if info.data.get("status") == "rejected" and (not v or not v.strip()):
            raise ValueError("Feedback/reason is required when rejecting a daily update.")
        return v.strip() if v else None


class DailyUpdateRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    employee_name: str
    employee_email: str | None = None
    task_id: int | None = None
    task_title: str | None = None
    date: date
    description: str
    hours_spent: float | None = None
    attachment_url: str | None = None
    proof_link: str | None = None
    status: DailyUpdateStatusLiteral
    manager_feedback: str | None = None
    reviewed_by_id: int | None = None
    reviewer_name: str | None = None
    reviewed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_model(cls, record: "DailyUpdate") -> "DailyUpdateRead":
        return cls(
            id=record.id,
            user_id=record.user_id,
            employee_name=record.user.full_name if record.user else f"User {record.user_id}",
            employee_email=record.user.email if record.user else None,
            task_id=record.task_id,
            task_title=record.task.title if record.task else None,
            date=record.date,
            description=record.description,
            hours_spent=record.hours_spent,
            attachment_url=record.attachment_url,
            proof_link=record.proof_link,
            status=record.status,  # type: ignore[arg-type]
            manager_feedback=record.manager_feedback,
            reviewed_by_id=record.reviewed_by_id,
            reviewer_name=record.reviewed_by.full_name if record.reviewed_by else None,
            reviewed_at=record.reviewed_at,
            created_at=record.created_at,
            updated_at=record.updated_at,
        )



class DailyUpdateSummary(BaseModel):
    total: int
    pending: int
    approved: int
    rejected: int
