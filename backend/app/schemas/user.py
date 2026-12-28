from __future__ import annotations

from datetime import date
from typing import TYPE_CHECKING

from pydantic import BaseModel, ConfigDict

if TYPE_CHECKING:
    from app.models.user import User


class EmployeeProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    department: str | None
    job_title: str | None
    hire_date: date | None
    manager_id: int | None


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str
    avatar_url: str | None = None
    phone_number: str | None = None
    role: str
    employee_profile: EmployeeProfileRead | None = None

    @classmethod
    def from_model(cls, user: "User") -> "UserRead":
        """
        Builds the response manually rather than relying on from_attributes
        end-to-end: `User.role` is a related `Role` ORM object, not a plain
        string, so the `role: str` field needs an explicit `.name` lookup.
        """
        return cls(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            avatar_url=getattr(user, "avatar_url", None),
            phone_number=getattr(user, "phone_number", None),
            role=user.role.name,
            employee_profile=(
                EmployeeProfileRead.model_validate(user.employee_profile)
                if user.employee_profile
                else None
            ),
        )


class UserProfileUpdate(BaseModel):
    full_name: str | None = None
    phone_number: str | None = None
    avatar_url: str | None = None
    department: str | None = None
    job_title: str | None = None

