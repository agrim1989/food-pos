from datetime import datetime
from beanie import Document
from pydantic import Field
from pymongo import IndexModel, ASCENDING


class Item(Document):
    name: str
    brand: str
    category: str
    product_code: str
    branch_id: str
    is_deleted: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "items"
        indexes = [
            IndexModel([("branch_id", ASCENDING), ("is_deleted", ASCENDING)]),
            IndexModel([("branch_id", ASCENDING), ("product_code", ASCENDING)]),
            IndexModel([("branch_id", ASCENDING), ("category", ASCENDING), ("is_deleted", ASCENDING)]),
        ]
