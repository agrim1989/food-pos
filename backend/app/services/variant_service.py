from datetime import datetime
from fastapi import HTTPException
from app.models.variant import Variant, VariantProperty
from app.models.item import Item
from app.models.audit_log import AuditLog, ActionType, EntityType
from app.schemas.schemas import (
    VariantCreate, VariantUpdate, VariantResponse,
    BulkUpdateRequest, VariantPropertySchema,
)
from app.services.diff_service import diff_dicts, model_to_dict
from app.repositories.audit_log_repository import create_audit_log, create_many_audit_logs


def _to_response(doc: Variant) -> VariantResponse:
    return VariantResponse(
        id=str(doc.id),
        variant_name=doc.variant_name,
        selling_price=doc.selling_price,
        cost_price=doc.cost_price,
        quantity=doc.quantity,
        properties=[VariantPropertySchema(key=p.key, value=p.value) for p in doc.properties],
        item_id=doc.item_id,
        branch_id=doc.branch_id,
        is_deleted=doc.is_deleted,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )


async def _assert_item(item_id: str) -> str:
    item = await Item.get(item_id)
    if not item or item.is_deleted:
        raise HTTPException(status_code=404, detail="Item not found")
    return str(item.id)


async def create_variant(item_id: str, dto: VariantCreate, user: dict, request_id: str) -> VariantResponse:
    await _assert_item(item_id)
    doc = Variant(**dto.model_dump(), item_id=item_id)
    await doc.insert()
    await create_audit_log(AuditLog(
        user_id=user["user_id"], user_name=user["user_name"],
        branch_id=doc.branch_id, store_id=user.get("store_id"),
        action=ActionType.CREATE, entity_type=EntityType.VARIANT,
        entity_id=str(doc.id), item_id=item_id,
        changes=[], request_id=request_id,
    ))
    return _to_response(doc)


async def get_variant(variant_id: str) -> VariantResponse:
    doc = await Variant.get(variant_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Variant not found")
    return _to_response(doc)


async def list_variants(item_id: str) -> list[VariantResponse]:
    docs = await Variant.find({"item_id": item_id, "is_deleted": False}).to_list()
    return [_to_response(d) for d in docs]


async def update_variant(variant_id: str, dto: VariantUpdate, user: dict, request_id: str) -> VariantResponse:
    doc = await Variant.get(variant_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Variant not found")

    before = model_to_dict(doc)
    for k, v in dto.model_dump(exclude_none=True).items():
        setattr(doc, k, v)
    doc.updated_at = datetime.utcnow()
    await doc.save()

    changes = diff_dicts(before, model_to_dict(doc))
    if changes:
        await create_audit_log(AuditLog(
            user_id=user["user_id"], user_name=user["user_name"],
            branch_id=doc.branch_id, store_id=user.get("store_id"),
            action=ActionType.UPDATE, entity_type=EntityType.VARIANT,
            entity_id=str(doc.id), item_id=doc.item_id,
            changes=changes, request_id=request_id,
        ))
    return _to_response(doc)


async def delete_variant(variant_id: str, user: dict, request_id: str) -> None:
    doc = await Variant.get(variant_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Variant not found")
    doc.is_deleted = True
    doc.updated_at = datetime.utcnow()
    await doc.save()
    await create_audit_log(AuditLog(
        user_id=user["user_id"], user_name=user["user_name"],
        branch_id=doc.branch_id, store_id=user.get("store_id"),
        action=ActionType.DELETE, entity_type=EntityType.VARIANT,
        entity_id=str(doc.id), item_id=doc.item_id,
        changes=[], request_id=request_id,
    ))


async def bulk_update_variants(item_id: str, payload: BulkUpdateRequest, user: dict, request_id: str) -> list[VariantResponse]:
    await _assert_item(item_id)
    now = datetime.utcnow()
    results: list[VariantResponse] = []
    logs: list[AuditLog] = []

    for item in payload.updates:
        doc = await Variant.get(item.variant_id)
        if not doc or doc.is_deleted:
            continue
        before = model_to_dict(doc)
        for k, v in item.updates.model_dump(exclude_none=True).items():
            setattr(doc, k, v)
        doc.updated_at = now
        await doc.save()

        changes = diff_dicts(before, model_to_dict(doc))
        if changes:
            logs.append(AuditLog(
                user_id=user["user_id"], user_name=user["user_name"],
                branch_id=doc.branch_id, store_id=user.get("store_id"),
                action=ActionType.UPDATE, entity_type=EntityType.VARIANT,
                entity_id=str(doc.id), item_id=item_id,
                changes=changes, timestamp=now,
                request_id=request_id,
            ))
        results.append(_to_response(doc))

    if logs:
        try:
            await create_many_audit_logs(logs)
        except Exception as e:
            import logging
            logging.error(f"Audit log batch write failed [request_id={request_id}]: {e}")

    return results


async def upsert_property(variant_id: str, prop: VariantPropertySchema, user: dict, request_id: str) -> VariantResponse:
    doc = await Variant.get(variant_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Variant not found")
    before = model_to_dict(doc)

    existing = next((p for p in doc.properties if p.key == prop.key), None)
    if existing:
        existing.value = prop.value
    else:
        doc.properties.append(VariantProperty(key=prop.key, value=prop.value))
    doc.updated_at = datetime.utcnow()
    await doc.save()

    changes = diff_dicts(before, model_to_dict(doc))
    if changes:
        await create_audit_log(AuditLog(
            user_id=user["user_id"], user_name=user["user_name"],
            branch_id=doc.branch_id, store_id=user.get("store_id"),
            action=ActionType.UPDATE, entity_type=EntityType.VARIANT,
            entity_id=str(doc.id), item_id=doc.item_id,
            changes=changes, request_id=request_id,
        ))
    return _to_response(doc)


async def remove_property(variant_id: str, key: str, user: dict, request_id: str) -> VariantResponse:
    doc = await Variant.get(variant_id)
    if not doc or doc.is_deleted:
        raise HTTPException(status_code=404, detail="Variant not found")
    before = model_to_dict(doc)
    doc.properties = [p for p in doc.properties if p.key != key]
    doc.updated_at = datetime.utcnow()
    await doc.save()

    changes = diff_dicts(before, model_to_dict(doc))
    if changes:
        await create_audit_log(AuditLog(
            user_id=user["user_id"], user_name=user["user_name"],
            branch_id=doc.branch_id, store_id=user.get("store_id"),
            action=ActionType.UPDATE, entity_type=EntityType.VARIANT,
            entity_id=str(doc.id), item_id=doc.item_id,
            changes=changes, request_id=request_id,
        ))
    return _to_response(doc)
