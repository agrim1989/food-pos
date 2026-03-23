import uuid
from fastapi import APIRouter, Depends, Request
from app.schemas.schemas import ItemCreate, ItemUpdate, ItemResponse
from app.services import item_service
from app.core.security import require_authenticated_user
from app.core import rbac

router = APIRouter(prefix="/items", tags=["Items"])


def _req_id(request: Request) -> str:
    return request.headers.get("x-request-id", str(uuid.uuid4()))


@router.post("", response_model=ItemResponse, status_code=201)
async def create_item(
    body: ItemCreate,
    request: Request,
    user=Depends(require_authenticated_user),
):
    await rbac.assert_can_access_branch(user, body.branch_id)
    return await item_service.create_item(body, user, _req_id(request))


@router.get("/branch/{branch_id}", response_model=list[ItemResponse])
async def list_items(branch_id: str, user=Depends(require_authenticated_user)):
    await rbac.assert_can_access_branch(user, branch_id)
    return await item_service.list_items(branch_id)


@router.get("/{item_id}", response_model=ItemResponse)
async def get_item(item_id: str, user=Depends(require_authenticated_user)):
    await rbac.get_item_for_access(user, item_id)
    return await item_service.get_item(item_id)


@router.patch("/{item_id}", response_model=ItemResponse)
async def update_item(
    item_id: str,
    body: ItemUpdate,
    request: Request,
    user=Depends(require_authenticated_user),
):
    await rbac.get_item_for_access(user, item_id)
    return await item_service.update_item(item_id, body, user, _req_id(request))


@router.delete("/{item_id}", status_code=204)
async def delete_item(item_id: str, request: Request, user=Depends(require_authenticated_user)):
    await rbac.get_item_for_access(user, item_id)
    await item_service.delete_item(item_id, user, _req_id(request))
