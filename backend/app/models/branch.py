from datetime import datetime
from beanie import Document
from pydantic import Field
from pymongo import IndexModel, ASCENDING


class Branch(Document):
    store_id: str
    name: str
    address: str
    city: str
    phone: str
    manager_name: str
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "branches"
        indexes = [
            IndexModel([("store_id", ASCENDING)]),
            IndexModel([("store_id", ASCENDING), ("is_active", ASCENDING)]),
        ]
