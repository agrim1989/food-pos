from datetime import datetime
from fastapi import HTTPException
from app.models.item import Item
from app.models.audit_log import AuditLog, ActionType, EntityType
from app.schemas.schemas import ItemCreate, ItemUpdate, ItemResponse
from app.services.diff_service import diff_dicts, model_to_dict
from app.repositories.audit_log_repository import create_audit_log


def _to_response(doc: Item) -> ItemResponse:
    return ItemResponse(
        id=str(doc.id),
        name=doc.name,
        brand=doc.brand,
        category=doc.category,
        product_code=doc.product_code,
        branch_id=doc.branch_id,
        is_deleted=doc.is_deleted,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )


async def create_item(dto: ItemCreate, user: dict, request_id: str) -> ItemResponse:
    doc = Item(**dto.model_dump())
    await doc.insert()

    await create_audit_log(AuditLog(
        user_id=user["user_id"],
        user_name=user["user_name"],
        branch_id=doc.branch_id,
        store_id=user.get("store_id"),
        action=ActionType.CREATE,
        entity_type=EntityType.ITEM,
        entity_id=str(doc.id),
        item_id=str(doc.id),
        changes=[],
        request_id=request_id,
    ))
    return _to_response(doc)


async def get_item(item_id: str) -> ItemResponse:
    doc = await Item.get(item_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Item not found")
    return _to_response(doc)


async def list_items(branch_id: str) -> list[ItemResponse]:
    docs = await Item.find({"branch_id": branch_id, "is_deleted": False}).to_list()
    return [_to_response(d) for d in docs]


async def update_item(item_id: str, dto: ItemUpdate, user: dict, request_id: str) -> ItemResponse:
    doc = await Item.get(item_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Item not found")

    before = model_to_dict(doc)
    updates = dto.model_dump(exclude_none=True)
    for k, v in updates.items():
        setattr(doc, k, v)
    doc.updated_at = datetime.utcnow()
    await doc.save()

    changes = diff_dicts(before, model_to_dict(doc))
    if changes:
        await create_audit_log(AuditLog(
            user_id=user["user_id"], user_name=user["user_name"],
            branch_id=doc.branch_id, store_id=user.get("store_id"),
            action=ActionType.UPDATE, entity_type=EntityType.ITEM,
            entity_id=str(doc.id), item_id=str(doc.id),
            changes=changes, request_id=request_id,
        ))
    return _to_response(doc)


async def delete_item(item_id: str, user: dict, request_id: str) -> None:
    doc = await Item.get(item_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Item not found")
    doc.is_deleted = True
    doc.updated_at = datetime.utcnow()
    await doc.save()
    await create_audit_log(AuditLog(
        user_id=user["user_id"], user_name=user["user_name"],
        branch_id=doc.branch_id, store_id=user.get("store_id"),
        action=ActionType.DELETE, entity_type=EntityType.ITEM,
        entity_id=str(doc.id), item_id=str(doc.id),
        changes=[], request_id=request_id,
    ))
