from datetime import datetime
from typing import Optional
from beanie import Document
from pydantic import Field
from pymongo import IndexModel, ASCENDING


class User(Document):
    username: str
    hashed_password: str
    full_name: str
    email: str
    role: str = "staff"          # "admin" | "manager" | "staff"
    store_id: Optional[str] = None
    allowed_branch_ids: list[str] = []
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "users"
        indexes = [
            IndexModel([("username", ASCENDING)]),
            IndexModel([("store_id", ASCENDING)]),
        ]
