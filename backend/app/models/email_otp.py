from __future__ import annotations

from datetime import datetime

# pyrefly: ignore [missing-import]
from sqlalchemy import Boolean, DateTime, String, func
# pyrefly: ignore [missing-import
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class EmailOTP(Base):
    """
    Stores 6-digit OTP codes issued for email verification during registration.
    """

    __tablename__ = "email_otps"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    otp_code: Mapped[str] = mapped_column(String(6), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    def __repr__(self) -> str:
        return f"<EmailOTP id={self.id} email={self.email!r} is_used={self.is_used}>"
