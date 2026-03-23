from fastapi import APIRouter, Depends, Query, HTTPException, status
from app.repositories.audit_log_repository import get_activity_feed, get_entity_history
from app.services.rollback_service import rollback_request
from app.schemas.schemas import PaginatedResponse
from app.core.security import require_authenticated_user
from app.core import rbac
from typing import Optional

router = APIRouter(tags=["Audit & Activity Feed"])


@router.get("/activity-feed", response_model=PaginatedResponse)
async def activity_feed(
    branch_id: Optional[str] = Query(None),
    user_id: Optional[str] = Query(None),
    item_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    user: dict = Depends(require_authenticated_user),
):
    if not rbac.is_admin(user):
        if not branch_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="branch_id is required",
            )
        await rbac.assert_can_access_branch(user, branch_id)
    elif branch_id:
        await rbac.assert_can_access_branch(user, branch_id)
    return await get_activity_feed(
        branch_id=branch_id,
        user_id=user_id,
        item_id=item_id,
        page=page,
        limit=limit,
    )


@router.get("/audit/entity/{entity_id}", response_model=PaginatedResponse)
async def entity_history(
    entity_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    user: dict = Depends(require_authenticated_user),
):
    bid = await rbac.resolve_entity_branch_id(entity_id)
    await rbac.assert_can_access_branch(user, bid)
    return await get_entity_history(entity_id, page, limit)


@router.post("/audit/rollback/{request_id}")
async def rollback(request_id: str, user: dict = Depends(require_authenticated_user)):
    await rbac.assert_rollback_allowed(user, request_id)
    return await rollback_request(request_id, user["user_id"], user["user_name"])
