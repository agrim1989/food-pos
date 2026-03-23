from datetime import datetime, timedelta
from typing import Optional
import bcrypt
from jose import JWTError, jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict:
    if not credentials:
        return {"user_id": "anonymous", "user_name": "Anonymous User",
                "role": "staff", "store_id": "", "branches": []}
    try:
        payload = decode_token(credentials.credentials)
        return {
            "user_id":   payload.get("sub", "unknown"),
            "user_name": payload.get("name", "Unknown User"),
            "role":      payload.get("role", "staff"),
            "store_id":  payload.get("store_id", ""),
            "branches":  payload.get("branches", []),
        }
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )


def is_superuser_role(role: str) -> bool:
    """Admin is the superuser: full control within their store (and all branches)."""
    return role == "admin"


async def require_authenticated_user(user: dict = Depends(get_current_user)) -> dict:
    if user.get("user_id") in (None, "", "anonymous"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    return user


async def require_manager_or_admin(user: dict = Depends(require_authenticated_user)) -> dict:
    role = user.get("role", "staff")
    if role not in ("admin", "manager"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Manager or admin access required",
        )
    return user


async def require_admin(user: dict = Depends(require_authenticated_user)) -> dict:
    if not is_superuser_role(user.get("role", "")):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return user

