"""Branch- and role-based access for catalog, audit, and rollback."""
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import HTTPException, status

from app.core.security import is_superuser_role
from app.models.audit_log import EntityType
from app.models.branch import Branch
from app.models.item import Item
from app.models.variant import Variant


def assert_authenticated(user: dict) -> None:
    if user.get("user_id") in (None, "", "anonymous"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )


def is_admin(user: dict) -> bool:
    return is_superuser_role(user.get("role", ""))


def parse_oid(s: str) -> ObjectId:
    try:
        return ObjectId(s)
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid id format")


async def get_branch_for_access(branch_id: str) -> Branch:
    oid = parse_oid(branch_id)
    b = await Branch.find_one({"_id": oid})
    if not b or not b.is_active:
        raise HTTPException(status_code=404, detail="Branch not found")
    return b


async def assert_can_access_branch(user: dict, branch_id: str) -> None:
    """Admin: any active branch in their store. Others: branch_id must be in JWT branches list."""
    assert_authenticated(user)
    b = await get_branch_for_access(branch_id)
    sid = (user.get("store_id") or "").strip()
    if sid and b.store_id != sid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot access this branch",
        )
    if is_admin(user):
        return
    allowed = [str(bid) for bid in (user.get("branches") or [])]
    if str(branch_id) not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not allowed for this branch",
        )


async def get_item_for_access(user: dict, item_id: str) -> Item:
    assert_authenticated(user)
    doc = await Item.get(item_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Item not found")
    await assert_can_access_branch(user, doc.branch_id)
    return doc


async def get_variant_for_access(user: dict, variant_id: str) -> Variant:
    assert_authenticated(user)
    doc = await Variant.get(variant_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Variant not found")
    await assert_can_access_branch(user, doc.branch_id)
    return doc


async def assert_rollback_allowed(user: dict, request_id: str) -> None:
    """Staff cannot rollback. Managers only if every touched item/variant is in their branches."""
    from app.repositories.audit_log_repository import get_logs_by_request_id

    assert_authenticated(user)
    role = user.get("role", "staff")
    if role == "staff":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Rollback requires manager or admin",
        )
    if role == "admin":
        return

    allowed = set(str(bid) for bid in (user.get("branches") or []))
    logs = await get_logs_by_request_id(request_id)
    if not logs:
        raise HTTPException(
            status_code=404,
            detail=f"No audit logs found for request_id '{request_id}'",
        )
    for log in logs:
        if log.entity_type == EntityType.ITEM:
            doc = await Item.get(log.entity_id)
        else:
            doc = await Variant.get(log.entity_id)
        if not doc:
            continue
        bid = doc.branch_id
        if bid not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Rollback includes entities outside your branches",
            )


async def resolve_entity_branch_id(entity_id: str) -> str:
    """Return branch_id for an item or variant id (including soft-deleted), or 404."""
    item = await Item.get(entity_id)
    if item:
        return item.branch_id
    var = await Variant.get(entity_id)
    if var:
        return var.branch_id
    raise HTTPException(status_code=404, detail="Entity not found")
