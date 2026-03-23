import uuid
from datetime import datetime
from fastapi import HTTPException
from app.models.item import Item
from app.models.variant import Variant
from app.models.audit_log import AuditLog, ActionType, EntityType
from app.repositories.audit_log_repository import get_logs_by_request_id, create_audit_log


async def rollback_request(request_id: str, user_id: str, user_name: str) -> dict:
    """
    Reverses all changes recorded under request_id by replaying audit logs
    in reverse chronological order.

    For each log entry:
      UPDATE → set each attribute back to old_value
      CREATE → soft-delete the entity
      DELETE → restore the entity (set is_deleted=False)

    Every reversal is itself audited under a new rollback_request_id so the
    audit trail remains complete and re-rollbackable.
    """
    logs = await get_logs_by_request_id(request_id)
    if not logs:
        raise HTTPException(status_code=404, detail=f"No audit logs found for request_id '{request_id}'")

    rollback_request_id = str(uuid.uuid4())
    now = datetime.utcnow()
    rolled_back = 0
    errors: list[str] = []

    for log in reversed(logs):  # reverse chronological
        try:
            await _reverse_log(log, user_id, user_name, rollback_request_id, now)
            rolled_back += 1
        except Exception as e:
            errors.append(f"Log {log.id}: {e}")

    return {
        "original_request_id":  request_id,
        "rollback_request_id":  rollback_request_id,
        "rolled_back":          rolled_back,
        "errors":               errors,
    }


async def _reverse_log(log: AuditLog, user_id: str, user_name: str, rollback_request_id: str, now: datetime) -> None:
    Model = Item if log.entity_type == EntityType.ITEM else Variant
    doc = await Model.get(log.entity_id)

    if log.action == ActionType.UPDATE:
        if not doc:
            raise ValueError("Document not found for rollback")
        for change in log.changes:
            setattr(doc, change.attribute, change.old_value)
        doc.updated_at = now
        await doc.save()

        await create_audit_log(AuditLog(
            user_id=user_id, user_name=user_name,
            branch_id=log.branch_id, store_id=log.store_id, # <-- preserve context
            action=ActionType.UPDATE, entity_type=log.entity_type,
            entity_id=log.entity_id, item_id=log.item_id,
            changes=[c.model_copy(update={"old_value": c.new_value, "new_value": c.old_value}) for c in log.changes],
            timestamp=now, request_id=rollback_request_id,
        ))

    elif log.action == ActionType.CREATE:
        if doc:
            doc.is_deleted = True
            doc.updated_at = now
            await doc.save()
        await create_audit_log(AuditLog(
            user_id=user_id, user_name=user_name,
            branch_id=log.branch_id, store_id=log.store_id, # <-- preserve context
            action=ActionType.DELETE, entity_type=log.entity_type,
            entity_id=log.entity_id, item_id=log.item_id,
            changes=[], timestamp=now, request_id=rollback_request_id,
        ))

    elif log.action == ActionType.DELETE:
        if doc:
            doc.is_deleted = False
            doc.updated_at = now
            await doc.save()
        await create_audit_log(AuditLog(
            user_id=user_id, user_name=user_name,
            branch_id=log.branch_id, store_id=log.store_id, # <-- preserve context
            action=ActionType.CREATE, entity_type=log.entity_type,
            entity_id=log.entity_id, item_id=log.item_id,
            changes=[], timestamp=now, request_id=rollback_request_id,
        ))
