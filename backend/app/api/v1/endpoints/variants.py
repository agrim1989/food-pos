import uuid
from fastapi import APIRouter, Depends, Request, HTTPException, status
from app.schemas.schemas import VariantCreate, VariantUpdate, VariantResponse, BulkUpdateRequest, VariantPropertySchema
from app.services import variant_service
from app.models.variant import Variant
from app.core.security import require_authenticated_user
from app.core import rbac

router = APIRouter(tags=["Variants"])


def _req_id(request: Request) -> str:
    return request.headers.get("x-request-id", str(uuid.uuid4()))


@router.post("/items/{item_id}/variants", response_model=VariantResponse, status_code=201,
             summary="Create a variant under an item")
async def create_variant(
    item_id: str,
    body: VariantCreate,
    request: Request,
    user=Depends(require_authenticated_user),
):
    item = await rbac.get_item_for_access(user, item_id)
    if body.branch_id != item.branch_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="branch_id must match the item's branch",
        )
    await rbac.assert_can_access_branch(user, body.branch_id)
    return await variant_service.create_variant(item_id, body, user, _req_id(request))


@router.get("/items/{item_id}/variants", response_model=list[VariantResponse],
            summary="List all variants for an item")
async def list_variants(item_id: str, user=Depends(require_authenticated_user)):
    await rbac.get_item_for_access(user, item_id)
    return await variant_service.list_variants(item_id)


@router.patch("/items/{item_id}/variants/bulk", response_model=list[VariantResponse],
              summary="Bulk update multiple variants in one audited request")
async def bulk_update(
    item_id: str,
    body: BulkUpdateRequest,
    request: Request,
    user=Depends(require_authenticated_user),
):
    item = await rbac.get_item_for_access(user, item_id)
    for u in body.updates:
        doc = await Variant.get(u.variant_id)
        if not doc or doc.is_deleted or doc.item_id != item_id:
            raise HTTPException(status_code=404, detail="Variant not found")
        if doc.branch_id != item.branch_id:
            raise HTTPException(status_code=400, detail="Variant branch mismatch")
        await rbac.assert_can_access_branch(user, doc.branch_id)
    return await variant_service.bulk_update_variants(
        item_id, body, user, _req_id(request)
    )


@router.get("/variants/{variant_id}", response_model=VariantResponse,
            summary="Get a single variant by ID")
async def get_variant(variant_id: str, user=Depends(require_authenticated_user)):
    await rbac.get_variant_for_access(user, variant_id)
    return await variant_service.get_variant(variant_id)


@router.patch("/variants/{variant_id}", response_model=VariantResponse,
            summary="Update variant fields (name, prices, quantity)")
async def update_variant(
    variant_id: str,
    body: VariantUpdate,
    request: Request,
    user=Depends(require_authenticated_user),
):
    await rbac.get_variant_for_access(user, variant_id)
    return await variant_service.update_variant(
        variant_id, body, user, _req_id(request)
    )


@router.delete("/variants/{variant_id}", status_code=204,
               summary="Soft-delete a variant")
async def delete_variant(variant_id: str, request: Request, user=Depends(require_authenticated_user)):
    await rbac.get_variant_for_access(user, variant_id)
    await variant_service.delete_variant(variant_id, user, _req_id(request))


@router.put("/variants/{variant_id}/properties", response_model=VariantResponse,
            summary="Add a new property to a variant")
async def add_property(
    variant_id: str,
    body: VariantPropertySchema,
    request: Request,
    user=Depends(require_authenticated_user),
):
    await rbac.get_variant_for_access(user, variant_id)
    return await variant_service.upsert_property(
        variant_id, body, user, _req_id(request)
    )


@router.patch("/variants/{variant_id}/properties/{key}", response_model=VariantResponse,
              summary="Modify the value of an existing property by key")
async def modify_property(
    variant_id: str,
    key: str,
    body: VariantPropertySchema,
    request: Request,
    user=Depends(require_authenticated_user),
):
    from app.schemas.schemas import VariantPropertySchema as VPS

    await rbac.get_variant_for_access(user, variant_id)
    return await variant_service.upsert_property(
        variant_id, VPS(key=key, value=body.value), user, _req_id(request)
    )


@router.delete("/variants/{variant_id}/properties/{key}", response_model=VariantResponse,
               summary="Remove a property from a variant by key")
async def remove_property(
    variant_id: str,
    key: str,
    request: Request,
    user=Depends(require_authenticated_user),
):
    await rbac.get_variant_for_access(user, variant_id)
    return await variant_service.remove_property(
        variant_id, key, user, _req_id(request)
    )
