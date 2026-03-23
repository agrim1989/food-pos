from datetime import datetime
from enum import Enum
from typing import Any, Optional
from beanie import Document
from pydantic import BaseModel, Field
from pymongo import IndexModel, ASCENDING, DESCENDING
import uuid


class ActionType(str, Enum):
    CREATE = "CREATE"
    UPDATE = "UPDATE"
    DELETE = "DELETE"


class EntityType(str, Enum):
    ITEM = "Item"
    VARIANT = "Variant"
    SALE = "Sale"
    OTHER = "Other"


class AttributeChange(BaseModel):
    attribute: str
    old_value: Any = None
    new_value: Any = None


class AuditLog(Document):
    user_id: str
    user_name: str
    branch_id: Optional[str] = None
    store_id: Optional[str] = None
    action: ActionType
    entity_type: EntityType
    entity_id: str
    item_id: str
    changes: list[AttributeChange] = []
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    request_id: str = Field(default_factory=lambda: str(uuid.uuid4()))

    class Settings:
        name = "audit_logs"
        indexes = [
            IndexModel([("branch_id", ASCENDING), ("timestamp", DESCENDING)]),
            IndexModel([("item_id", ASCENDING), ("user_id", ASCENDING), ("timestamp", DESCENDING)]),
            IndexModel([("entity_id", ASCENDING), ("timestamp", DESCENDING)]),
            IndexModel([("user_id", ASCENDING), ("timestamp", DESCENDING)]),
            IndexModel([("request_id", ASCENDING)]),
        ]
