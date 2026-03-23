from datetime import datetime
from beanie import Document
from pydantic import Field
from pymongo import IndexModel, ASCENDING


class Store(Document):
    name: str
    owner_name: str
    email: str
    phone: str
    address: str
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "stores"
        indexes = [
            IndexModel([("email", ASCENDING)]),
        ]
