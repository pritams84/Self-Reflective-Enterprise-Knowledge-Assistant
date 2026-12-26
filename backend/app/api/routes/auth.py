from fastapi import APIRouter, Depends, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import settings
from app.core.exceptions import AppException
from app.core.security import create_access_token, hash_password, verify_password
from app.database.models import User
from app.database.postgres import get_db
from app.schemas.auth import LoginRequest, RegisterRequest

router = APIRouter(prefix="/auth", tags=["auth"])
limiter = Limiter(key_func=get_remote_address)


@router.post("/register")
def register(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing:
        raise AppException(409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists")

    user = User(
        username=payload.username,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role="employee",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "success": True,
        "message": "User registered successfully",
        "trace_id": request.state.trace_id,
        "data": {
            "user_id": str(user.id),
            "username": user.username,
            "email": user.email,
            "role": user.role,
        },
    }


@router.post("/login")
@limiter.limit(settings.rate_limit_login)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    user = db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise AppException(401, "INVALID_CREDENTIALS", "Invalid email or password")
    if not user.is_active:
        raise AppException(401, "USER_INACTIVE", "User account is inactive")

    token = create_access_token(str(user.id), user.role)
    return {
        "success": True,
        "message": "Login successful",
        "trace_id": request.state.trace_id,
        "data": {
            "access_token": token,
            "token_type": "bearer",
            "expires_in": settings.jwt_expires_in,
        },
    }


@router.get("/me")
def me(request: Request, current_user: User = Depends(get_current_user)) -> dict:
    return {
        "success": True,
        "message": "Request completed successfully",
        "trace_id": request.state.trace_id,
        "data": {
            "user_id": str(current_user.id),
            "username": current_user.username,
            "email": current_user.email,
            "role": current_user.role,
        },
    }
