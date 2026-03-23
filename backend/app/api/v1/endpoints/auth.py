from fastapi import APIRouter, Depends, HTTPException
from app.schemas.schemas import LoginRequest, TokenResponse
from app.core.security import create_access_token, verify_password, require_admin
from app.models.user import User

router = APIRouter(tags=["Auth"])


@router.get("/auth/users-debug")
async def debug_users(_admin=Depends(require_admin)):
    """Dev-only: list usernames to verify seeding worked. Remove in production."""
    users = await User.find_all().to_list()
    return [{"username": u.username, "role": u.role, "active": u.is_active} for u in users]


@router.post("/auth/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    # Use raw pymongo dict filter — avoids Beanie ORM field-mapping edge cases
    user = await User.find_one({"username": body.username.lower().strip()})

    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account disabled")

    token = create_access_token({
        "sub":      str(user.id),
        "name":     user.full_name,
        "role":     user.role,
        "store_id": user.store_id or "",
        "branches": user.allowed_branch_ids,
    })
    return TokenResponse(
        access_token=token,
        user_id=str(user.id),
        user_name=user.full_name,
        role=user.role,
        store_id=user.store_id or "",
        allowed_branch_ids=user.allowed_branch_ids,
    )

