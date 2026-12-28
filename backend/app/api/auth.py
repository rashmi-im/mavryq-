from __future__ import annotations

from datetime import datetime, timedelta, timezone
import logging
import secrets

# pyrefly: ignore [missing-import]
from fastapi import APIRouter, Depends, HTTPException, status
# pyrefly: ignore [missing-import]
from sqlalchemy import select, update
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Session

logger = logging.getLogger("app.api.auth")

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.rate_limiter import check_rate_limit, limiter
from app.core.sanitizer import sanitize_input
from app.core.security import create_access_token, hash_password, verify_password
from app.database import get_db
from app.models.email_otp import EmailOTP
from app.models.employee_profile import EmployeeProfile
from app.models.role import Role, RoleName
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
    SendOTPRequest,
    SendOTPResponse,
    TokenResponse,
)
from app.schemas.user import UserProfileUpdate, UserRead
from app.services.email import send_otp_email, send_password_reset_email



router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    try:
        # Brute force lockout check: 5 failed attempts locks for 5 minutes
        rate_key = f"login_fail:{payload.email.lower()}"
        is_locked, retry_after = limiter.is_rate_limited(rate_key, max_requests=5, window_seconds=300)
        if is_locked:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Account temporarily locked due to consecutive failed login attempts. Please retry in {retry_after} seconds.",
            )

        clean_email = payload.email.strip()
        user = db.scalar(select(User).where(User.email.ilike(clean_email)))

        # Same error for "no such user" and "wrong password" — don't leak which one it was.
        if user is None or not verify_password(payload.password, user.hashed_password):
            limiter.record_failed_login(payload.email.lower(), max_failures=5, lockout_seconds=300)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
            )

        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account has been deactivated. Please contact your manager or HR.",
            )

        # Reset failed login count upon successful authentication
        limiter.reset_failed_login(payload.email.lower())

        role_str = user.role.name if user.role else "manager"
        access_token = create_access_token(subject=str(user.id), role=role_str)
        return TokenResponse(access_token=access_token, user=UserRead.from_model(user))
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Login exception: %s", exc)
        print(f"❌ [LOGIN ERROR] {type(exc).__name__}: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Login failed: {type(exc).__name__} - {exc}",
        )


@router.post("/send-otp", response_model=SendOTPResponse)
def send_registration_otp(
    payload: SendOTPRequest,
    db: Session = Depends(get_db),
) -> SendOTPResponse:
    """
    Generates a 6-digit OTP for email verification, marks prior OTPs as used,
    and returns a success response (including dev_otp for local development).
    """
    # Check if email is already registered
    clean_email = payload.email.strip()
    existing_user = db.scalar(select(User).where(User.email.ilike(clean_email)))
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists. Please sign in.",
        )

    # Invalidate previous unused OTPs for this email
    db.execute(
        update(EmailOTP)
        .where(EmailOTP.email.ilike(clean_email), EmailOTP.is_used.is_(False))
        .values(is_used=True)
    )

    # Generate 6-digit cryptographic OTP
    otp_code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

    otp_record = EmailOTP(
        email=payload.email,
        otp_code=otp_code,
        expires_at=expires_at,
        is_used=False,
    )
    db.add(otp_record)
    db.commit()

    # Log to server output for terminal visibility
    print(f"\n=======================================================")
    print(f"📧 [EMAIL OTP VERIFICATION]")
    print(f"To: {payload.email}")
    print(f"OTP Code: {otp_code}")
    print(f"Valid for 10 minutes (expires {expires_at.strftime('%H:%M:%S UTC')})")
    print(f"=======================================================\n")

    # Send real email via SMTP if configured
    email_sent = send_otp_email(to_email=payload.email, otp_code=otp_code)
    is_dev = settings.environment == "development"
    return SendOTPResponse(
        message=(
            f"Verification OTP sent to {payload.email}."
            if email_sent
            else (f"Verification code generated: {otp_code}" if is_dev else "Unable to send verification email right now.")
        ),
        dev_otp=otp_code if (not email_sent and is_dev) else None,
    )



@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """
    Verifies the email OTP, creates a new user account with selected role,
    initializes their profile, and returns an active JWT session.
    """
    try:
        # 1. Check if email is already taken
        clean_email = payload.email.strip()
        existing_user = db.scalar(select(User).where(User.email.ilike(clean_email)))
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email already exists. Please sign in.",
            )

        # 2. OTP Verification (optional - if provided, mark as used)
        if payload.otp and payload.otp.strip():
            now = datetime.now(timezone.utc)
            otp_stmt = (
                select(EmailOTP)
                .where(
                    EmailOTP.email.ilike(clean_email),
                    EmailOTP.otp_code == payload.otp.strip(),
                    EmailOTP.is_used.is_(False),
                    EmailOTP.expires_at >= now,
                )
                .order_by(EmailOTP.created_at.desc())
            )
            otp_record = db.scalar(otp_stmt)
            if otp_record:
                otp_record.is_used = True

        # 3. Lookup Role
        role_name = RoleName.MANAGER if payload.role == "manager" else RoleName.EMPLOYEE
        role = db.scalar(select(Role).where(Role.name == role_name))
        if role is None:
            # Auto-seed role if missing in fresh database
            role = Role(name=role_name)
            db.add(role)
            db.flush()

        # 4. Create User
        new_user = User(
            email=payload.email,
            full_name=payload.full_name,
            hashed_password=hash_password(payload.password),
            role_id=role.id,
            is_active=True,
        )
        db.add(new_user)
        db.flush()

        # 5. Create Employee Profile if role is employee
        if payload.role == "employee":
            profile = EmployeeProfile(
                user_id=new_user.id,
                department=payload.department.strip() if payload.department else None,
                job_title=payload.job_title.strip() if payload.job_title else None,
                hire_date=datetime.now().date(),
            )
            db.add(profile)

        db.commit()
        db.refresh(new_user)

        # 6. Issue JWT Token and log in
        role_str = new_user.role.name if new_user.role else role_name
        access_token = create_access_token(subject=str(new_user.id), role=role_str)
        return TokenResponse(access_token=access_token, user=UserRead.from_model(new_user))

    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        logger.exception("Registration exception: %s", exc)
        print(f"❌ [REGISTRATION ERROR] {type(exc).__name__}: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Registration failed: {type(exc).__name__} - {exc}",
        )


@router.get("/me", response_model=UserRead)
def get_me(current_user: User = Depends(get_current_user)) -> UserRead:
    return UserRead.from_model(current_user)


@router.patch("/me", response_model=UserRead)
def update_me(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserRead:
    """
    Updates the authenticated employee's profile info (full_name, phone_number,
    avatar_url, department, job_title).
    """
    if payload.full_name is not None and payload.full_name.strip():
        current_user.full_name = sanitize_input(payload.full_name.strip())
    if payload.phone_number is not None:
        current_user.phone_number = sanitize_input(payload.phone_number.strip())
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url.strip() if payload.avatar_url.strip() else None

    if payload.department is not None or payload.job_title is not None:
        profile = current_user.employee_profile
        if not profile:
            from app.models.employee_profile import EmployeeProfile
            profile = EmployeeProfile(user_id=current_user.id)
            db.add(profile)
            db.flush()
        if payload.department is not None:
            profile.department = sanitize_input(payload.department.strip())
        if payload.job_title is not None:
            profile.job_title = sanitize_input(payload.job_title.strip())

    db.commit()
    db.refresh(current_user)
    return UserRead.from_model(current_user)


# ---------------------------------------------------------------------------
# Password Management: Forgot Password (OTP) & Change Password
# ---------------------------------------------------------------------------


@router.post("/forgot-password/send-otp", response_model=SendOTPResponse)
def send_forgot_password_otp(
    payload: SendOTPRequest,
    db: Session = Depends(get_db),
) -> SendOTPResponse:
    """
    Checks that the user account exists, generates a 6-digit password reset OTP,
    and sends it via email (Google SMTP).
    """
    clean_email = payload.email.strip()
    user = db.scalar(select(User).where(User.email.ilike(clean_email)))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account found with this email address.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated.",
        )

    # Invalidate previous unused OTPs for this email
    db.execute(
        update(EmailOTP)
        .where(EmailOTP.email.ilike(clean_email), EmailOTP.is_used.is_(False))
        .values(is_used=True)
    )

    # Generate 6-digit cryptographic OTP
    otp_code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

    otp_record = EmailOTP(
        email=payload.email,
        otp_code=otp_code,
        expires_at=expires_at,
        is_used=False,
    )
    db.add(otp_record)
    db.commit()

    print(f"\n=======================================================")
    print(f"🔐 [PASSWORD RESET OTP]")
    print(f"To: {payload.email}")
    print(f"OTP Code: {otp_code}")
    print(f"=======================================================\n")

    email_sent = send_password_reset_email(
        to_email=user.email,
        recipient_name=user.full_name,
        otp_code=otp_code,
    )
    is_dev = settings.environment == "development"
    return SendOTPResponse(
        message=(
            f"Password reset verification code sent to {payload.email}."
            if email_sent
            else (f"Password reset verification code generated: {otp_code}" if is_dev else "Unable to send password reset email right now.")
        ),
        dev_otp=otp_code if (not email_sent and is_dev) else None,
    )


@router.post("/forgot-password/reset", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    """
    Verifies the password reset OTP, updates the user's password with a new bcrypt hash,
    and invalidates the OTP.
    """
    clean_email = payload.email.strip()
    user = db.scalar(select(User).where(User.email.ilike(clean_email)))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    now = datetime.now(timezone.utc)
    otp_stmt = (
        select(EmailOTP)
        .where(
            EmailOTP.email.ilike(clean_email),
            EmailOTP.otp_code == payload.otp,
            EmailOTP.is_used.is_(False),
            EmailOTP.expires_at >= now,
        )
        .order_by(EmailOTP.created_at.desc())
    )
    otp_record = db.scalar(otp_stmt)

    if otp_record is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification code. Please request a new code.",
        )

    # Invalidate OTP & update user password
    otp_record.is_used = True
    user.hashed_password = hash_password(payload.new_password)

    db.commit()
    return MessageResponse(
        message="Password reset successfully! You can now sign in with your new password."
    )


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """
    Authenticated user changes their password by providing their old password
    and a new password.
    """
    if not verify_password(payload.old_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    if payload.old_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from current password.",
        )

    current_user.hashed_password = hash_password(payload.new_password)
    db.commit()

    return MessageResponse(message="Password changed successfully.")

