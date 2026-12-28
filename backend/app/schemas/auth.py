from typing import Literal
# pyrefly: ignore [missing-import]
from pydantic import BaseModel, EmailStr, Field, field_validator
# pyrefly: ignore [missing-import]
import email_validator

email_validator.SPECIAL_USE_DOMAIN_NAMES = []  # allow .test domains (used by local dev/seed data)

from app.schemas.user import UserRead


def normalize_email(email: str) -> str:
    return email.strip().lower()


class LoginRequest(BaseModel):
    email: EmailStr
    password: str

    @field_validator("email")
    @classmethod
    def normalize_email_field(cls, v: str) -> str:
        return normalize_email(str(v))


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class SendOTPRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalize_email_field(cls, v: str) -> str:
        return normalize_email(str(v))


class SendOTPResponse(BaseModel):
    message: str
    dev_otp: str | None = None  # Returned in development mode for easy testing


def validate_password_strength(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if not any(c.isalpha() for c in password):
        raise ValueError("Password must contain at least one letter.")
    if not any(c.isdigit() or not c.isalnum() for c in password):
        raise ValueError("Password must contain at least one number or special character.")
    return password


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8)
    otp: str | None = None
    role: Literal["employee", "manager"] = "employee"
    department: str | None = None
    job_title: str | None = None

    @field_validator("email")
    @classmethod
    def normalize_email_field(cls, v: str) -> str:
        return normalize_email(str(v))

    @field_validator("password")
    @classmethod
    def password_rules(cls, v: str) -> str:
        return validate_password_strength(v)

    @field_validator("full_name")
    @classmethod
    def name_not_blank(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Full name cannot be blank.")
        return v


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8)

    @field_validator("new_password")
    @classmethod
    def password_rules(cls, v: str) -> str:
        return validate_password_strength(v)

    @field_validator("otp")
    @classmethod
    def otp_digits(cls, v: str) -> str:
        v = v.strip()
        if not v.isdigit() or len(v) != 6:
            raise ValueError("OTP must be a 6-digit number.")
        return v


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=8)

    @field_validator("new_password")
    @classmethod
    def password_rules(cls, v: str) -> str:
        return validate_password_strength(v)


class MessageResponse(BaseModel):
    message: str
    dev_otp: str | None = None


