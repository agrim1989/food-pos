from datetime import datetime
from typing import Optional, List
from beanie import Document
from pydantic import BaseModel, Field
from pymongo import IndexModel, ASCENDING, DESCENDING


class SaleItem(BaseModel):
    item_id: str
    item_name: str
    item_category: Optional[str] = None
    variant_id: str
    variant_name: str
    quantity: int
    unit_price: float
    total_price: float


class Sale(Document):
    branch_id: str
    branch_name: Optional[str] = None
    store_id: str
    store_name: Optional[str] = None
    items: List[SaleItem]
    total_amount: float
    payment_method: str = "cash"  # "cash" | "card" | "online"
    customer_name: Optional[str] = None
    user_id: str
    user_name: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "sales"
        indexes = [
            IndexModel([("branch_id", ASCENDING), ("created_at", DESCENDING)]),
            IndexModel([("store_id", ASCENDING), ("created_at", DESCENDING)]),
            IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)]),
        ]
