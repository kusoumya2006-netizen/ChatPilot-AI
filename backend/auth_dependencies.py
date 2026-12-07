
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from supabase import create_client
from supabase_auth.errors import (
    AuthApiError,
    AuthInvalidCredentialsError,
    AuthInvalidJwtError,
    AuthSessionMissingError,
    UserDoesntExist,
)

from config import settings

security = HTTPBearer(auto_error=False)

_INVALID_TOKEN_CODES = {
    "bad_jwt",
    "invalid_jwt",
    "no_authorization",
    "session_not_found",
    "user_not_found",
    "user_banned",
    "otp_expired",
}


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
):
    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not credentials.credentials
        or not credentials.credentials.strip()
    ):
        raise _unauthorized("Authentication required")

    token = credentials.credentials.strip()

    if (
        not settings.SUPABASE_URL
        or not settings.SUPABASE_PUBLISHABLE_KEY
        or settings.SUPABASE_PUBLISHABLE_KEY.startswith("sb_secret_")
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service temporarily unavailable",
        )

    try:
        auth_client = create_client(
            settings.SUPABASE_URL,
            settings.SUPABASE_PUBLISHABLE_KEY,
        )
        response = auth_client.auth.get_user(token)

        if (
            response is None
            or response.user is None
            or not getattr(response.user, "id", None)
        ):
            raise _unauthorized("Invalid or expired access token")

        return response.user

    except HTTPException:
        raise
    except (
        AuthInvalidJwtError,
        AuthSessionMissingError,
        AuthInvalidCredentialsError,
        UserDoesntExist,
    ):
        raise _unauthorized("Invalid or expired access token")
    except AuthApiError as exc:
        if exc.status in (400, 401, 403, 404) or exc.code in _INVALID_TOKEN_CODES:
            raise _unauthorized("Invalid or expired access token")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service temporarily unavailable",
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service temporarily unavailable",
        )
