from __future__ import annotations

from typing import TYPE_CHECKING

# pyrefly: ignore [missing-import]
from sqlalchemy import Boolean, ForeignKey, String, Text
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.mixins import TimestampMixin

if TYPE_CHECKING:
    from app.models.employee_profile import EmployeeProfile
    from app.models.role import Role


class User(Base, TimestampMixin):
    """
    An authenticated account. Both managers and employees are Users —
    distinguished by `role`. Employee-specific fields (department, hire
    date, reporting manager) live on the related EmployeeProfile, not here,
    so this table stays small and identical in shape for every account type.
    """

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    phone_number: Mapped[str | None] = mapped_column(String(50), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"), nullable=False)
    role: Mapped["Role"] = relationship(back_populates="users")

    employee_profile: Mapped["EmployeeProfile | None"] = relationship(
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
        foreign_keys="EmployeeProfile.user_id",
    )

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email!r}>"
