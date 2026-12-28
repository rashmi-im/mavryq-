from __future__ import annotations

from datetime import date
from typing import TYPE_CHECKING

# pyrefly: ignore [missing-import]
from sqlalchemy import Date, ForeignKey, String
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.user import User


class EmployeeProfile(Base, TimestampMixin):
    """
    Employee-specific details, one-to-one with a User. Kept separate from
    User so manager accounts (which don't need a department/job title/
    reporting line) don't carry a pile of null columns.
    """

    __tablename__ = "employee_profiles"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), unique=True, nullable=False, index=True
    )

    department: Mapped[str | None] = mapped_column(String(255), nullable=True)
    job_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    hire_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    # Self-referential: the manager this employee reports to. Nullable so a
    # top-level manager account has no EmployeeProfile at all, and a newly
    # created employee can exist before a reporting line is assigned.
    manager_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)

    user: Mapped["User"] = relationship(back_populates="employee_profile", foreign_keys=[user_id])
    manager: Mapped["User | None"] = relationship(foreign_keys=[manager_id])

    def __repr__(self) -> str:
        return f"<EmployeeProfile id={self.id} user_id={self.user_id}>"
