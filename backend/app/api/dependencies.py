import uuid

import jwt
from fastapi import Depends, Header
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.security import decode_access_token
from app.database.models import User
from app.database.postgres import get_db


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    """Validate Bearer JWT and return the active User."""
    if not authorization or not authorization.startswith("Bearer "):
        raise AppException(401, "UNAUTHORIZED", "Missing or invalid authentication token")

    token = authorization.removeprefix("Bearer ").strip()
    try:
        payload = decode_access_token(token)
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise AppException(401, "UNAUTHORIZED", "Invalid or expired authentication token")

    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise AppException(401, "UNAUTHORIZED", "User account is inactive or not found")
    return user
