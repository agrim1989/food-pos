from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, Field, field_validator
from app.models.audit_log import ActionType, EntityType, AttributeChange


# ─── Item Schemas ──────────────────────────────────────────────────────────────

class ItemCreate(BaseModel):
    name: str
    brand: str
    category: str
    product_code: str
    branch_id: str


class ItemUpdate(BaseModel):
    name: Optional[str] = None
    brand: Optional[str] = None
    category: Optional[str] = None
    product_code: Optional[str] = None


class ItemResponse(BaseModel):
    id: str
    name: str
    brand: str
    category: str
    product_code: str
    branch_id: str
    is_deleted: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ─── Variant Schemas ───────────────────────────────────────────────────────────

class VariantPropertySchema(BaseModel):
    key: str
    value: str


class VariantCreate(BaseModel):
    variant_name: str
    selling_price: float = Field(gt=0)
    cost_price: float = Field(gt=0)
    quantity: int = Field(ge=0, default=0)
    properties: list[VariantPropertySchema] = []
    branch_id: str


class VariantUpdate(BaseModel):
    variant_name: Optional[str] = None
    selling_price: Optional[float] = Field(default=None, gt=0)
    cost_price: Optional[float] = Field(default=None, gt=0)
    quantity: Optional[int] = Field(default=None, ge=0)


class BulkVariantUpdate(BaseModel):
    variant_id: str
    updates: VariantUpdate


class BulkUpdateRequest(BaseModel):
    updates: list[BulkVariantUpdate]


class VariantResponse(BaseModel):
    id: str
    variant_name: str
    selling_price: float
    cost_price: float
    quantity: int
    properties: list[VariantPropertySchema]
    item_id: str
    branch_id: str
    is_deleted: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ─── Audit / Feed Schemas ──────────────────────────────────────────────────────

class AuditLogResponse(BaseModel):
    id: str
    user_id: str
    user_name: str
    action: ActionType
    entity_type: EntityType
    entity_id: str
    item_id: str
    changes: list[AttributeChange]
    timestamp: datetime
    request_id: str

    model_config = {"from_attributes": True}


class ActivityVariantSummary(BaseModel):
    variant_id: str
    variant_name: str
    changes: list[AttributeChange]


class ActivityFeedEntry(BaseModel):
    group_key: str
    user_id: str
    user_name: str
    action: ActionType
    entity_type: str
    item_id: str
    item_name: str
    window_start: datetime
    window_end: datetime
    item_changes: list[AttributeChange]
    variant_changes: list[ActivityVariantSummary]
    summary: str                  # human-readable label for the UI card


class PaginatedResponse(BaseModel):
    data: list[Any]
    total: int
    page: int
    limit: int
    total_pages: int


# ─── Auth Schemas ──────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    user_name: str
    role: str = "staff"
    store_id: str = ""
    allowed_branch_ids: list[str] = []


# ─── User management (manager / admin) ───────────────────────────────────────

class UserCreate(BaseModel):
    username: str
    password: str = Field(min_length=4)
    full_name: str
    email: str
    role: str = "staff"
    allowed_branch_ids: list[str] = []


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = Field(default=None, min_length=4)
    role: Optional[str] = None
    allowed_branch_ids: Optional[list[str]] = None
    is_active: Optional[bool] = None


class UserResponse(BaseModel):
    id: str
    username: str
    full_name: str
    email: str
    role: str
    store_id: Optional[str] = None
    allowed_branch_ids: list[str] = []
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class BranchTeamSummary(BaseModel):
    branch_id: str
    staff_count: int
    manager_count: int


class UserRosterEntry(BaseModel):
    """Slim user row for managers (no email or full name)."""

    id: str
    username: str
    role: str
    allowed_branch_ids: list[str] = []
    is_active: bool


# ─── Store / Branch (admin org CRUD) ───────────────────────────────────────────

class StoreCreate(BaseModel):
    name: str
    owner_name: str
    email: str
    phone: str
    address: str


class StoreUpdate(BaseModel):
    name: Optional[str] = None
    owner_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    is_active: Optional[bool] = None


class BranchCreate(BaseModel):
    name: str
    address: str
    city: str
    phone: str
    manager_name: str


class BranchUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    phone: Optional[str] = None
    manager_name: Optional[str] = None
    is_active: Optional[bool] = None


# ─── Sale Schemas ─────────────────────────────────────────────────────────────

class SaleItemSchema(BaseModel):
    item_id: str
    item_name: str
    item_category: Optional[str] = None
    variant_id: str
    variant_name: str
    quantity: int
    unit_price: float
    total_price: float

    model_config = {"from_attributes": True}


class SaleCreate(BaseModel):
    branch_id: str
    branch_name: Optional[str] = None
    items: list[SaleItemSchema]
    total_amount: float
    payment_method: str = "cash"
    customer_name: Optional[str] = None


class SaleResponse(BaseModel):
    id: str
    branch_id: str
    branch_name: Optional[str] = None
    store_id: str
    store_name: Optional[str] = None
    items: list[SaleItemSchema]
    total_amount: float
    payment_method: str
    customer_name: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}

    @field_validator("id", mode="before")
    @classmethod
    def transform_id(cls, v: Any) -> str:
        if v is None: return ""
        return str(v)


class SalesAnalyticsSummary(BaseModel):
    date: str
    total_sales: float
    order_count: int


class DashboardAnalytics(BaseModel):
    total_revenue: float
    total_orders: int
    daily_sales: list[SalesAnalyticsSummary]
    top_items: list["TopItem"] = []
    category_breakdown: list["CategorySummary"] = []
    payment_breakdown: list["PaymentMethodSummary"] = []
    recent_sales: list[SaleResponse] = []


class TopItem(BaseModel):
    name: str
    quantity: int
    revenue: float


class PaymentMethodSummary(BaseModel):
    method: str
    count: int
    revenue: float


class CategorySummary(BaseModel):
    category: str
    count: int
    revenue: float
