from __future__ import annotations

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database import get_db
from app.models.role import RoleName
from app.models.user import User

# tokenUrl is documentation-only (points Swagger's "Authorize" button at the
# JSON login endpoint) — the frontend calls /api/auth/login directly.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    Resolves the bearer token to a live User row. Re-reads the user (and
    role) from the database on every request rather than trusting the JWT's
    embedded role claim alone — if a manager is demoted or an account is
    deactivated, access is revoked on the very next request, not only after
    the token expires.
    """
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if token is None:
        raise credentials_error

    payload = decode_access_token(token)
    if payload is None:
        raise credentials_error

    user_id = payload.get("sub")
    if user_id is None:
        raise credentials_error

    user = db.get(User, int(user_id))
    if user is None or not user.is_active:
        raise credentials_error

    return user


def require_role(*allowed_roles: str):
    """
    Dependency factory: require_role(RoleName.MANAGER) protects a route so
    only that role can call it — a mismatched role gets 403, not a silently
    empty response, and an unauthenticated request gets 401 via
    get_current_user before the role is even checked.
    """

    def dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role.name not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource.",
            )
        return current_user

    return dependency


require_manager = require_role(RoleName.MANAGER)
require_employee = require_role(RoleName.EMPLOYEE)
