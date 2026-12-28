from __future__ import annotations

from typing import TYPE_CHECKING

# pyrefly: ignore [missing-import]
from sqlalchemy import String
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.user import User


class RoleName:
    """
    Fixed role names used throughout the app. Not a Python Enum on purpose —
    keeping roles as plain rows in a table (rather than a hardcoded enum
    column) means new roles can be added later via a migration/data seed
    without a schema change or a code deploy.
    """

    MANAGER = "manager"
    EMPLOYEE = "employee"


class Role(Base):
    """A user role (e.g. 'manager', 'employee'). Seeded by migration."""

    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)

    users: Mapped[list["User"]] = relationship(back_populates="role")

    def __repr__(self) -> str:
        return f"<Role id={self.id} name={self.name!r}>"
