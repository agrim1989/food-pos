from datetime import datetime
from beanie import Document
from pydantic import BaseModel, Field
from pymongo import IndexModel, ASCENDING


class VariantProperty(BaseModel):
    key: str
    value: str


class Variant(Document):
    variant_name: str
    selling_price: float
    cost_price: float
    quantity: int = 0
    properties: list[VariantProperty] = []
    item_id: str
    branch_id: str
    is_deleted: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "variants"
        indexes = [
            IndexModel([("item_id", ASCENDING), ("is_deleted", ASCENDING)]),
            IndexModel([("branch_id", ASCENDING), ("is_deleted", ASCENDING)]),
            IndexModel([("item_id", ASCENDING), ("variant_name", ASCENDING)]),
        ]
