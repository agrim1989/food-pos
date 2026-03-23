from fastapi import APIRouter, Depends, HTTPException, status
from app.models.store import Store
from app.models.branch import Branch
from app.core.security import require_authenticated_user, require_admin
from app.schemas.schemas import (
    StoreCreate,
    StoreUpdate,
    BranchCreate,
    BranchUpdate,
)

router = APIRouter(tags=["Stores & Branches"])


def _store_out(s: Store) -> dict:
    return {
        "id": str(s.id),
        "name": s.name,
        "owner_name": s.owner_name,
        "email": s.email,
        "phone": s.phone,
        "address": s.address,
        "is_active": s.is_active,
    }


def _branch_out(b: Branch) -> dict:
    return {
        "id": str(b.id),
        "name": b.name,
        "address": b.address,
        "city": b.city,
        "phone": b.phone,
        "manager_name": b.manager_name,
        "store_id": b.store_id,
        "is_active": b.is_active,
    }


def _admin_store_id(user: dict) -> str:
    sid = (user.get("store_id") or "").strip()
    if not sid:
        raise HTTPException(status_code=400, detail="User has no store assigned")
    return sid


@router.get("/stores")
async def list_stores(user=Depends(require_authenticated_user)):
    stores = await Store.find({"is_active": True}).to_list()
    return [_store_out(s) for s in stores]


@router.get("/stores/{store_id}/branches")
async def list_branches(store_id: str, user=Depends(require_authenticated_user)):
    if user.get("role") == "admin":
        branches = await Branch.find({"store_id": store_id}).to_list()
    else:
        branches = await Branch.find({"store_id": store_id, "is_active": True}).to_list()

    # Branch-level isolation: non-admins only see their allowed branches
    allowed = user.get("branches", [])
    role    = user.get("role", "staff")
    if role != "admin" and allowed:
        branches = [b for b in branches if str(b.id) in allowed]

    return [_branch_out(b) for b in branches]


# ── Admin-only org CRUD (single-store admin: scoped to JWT store_id) ─────────


@router.post("/stores", status_code=status.HTTP_201_CREATED)
async def create_store(body: StoreCreate, _admin=Depends(require_admin)):
    s = Store(
        name=body.name.strip(),
        owner_name=body.owner_name.strip(),
        email=body.email.strip(),
        phone=body.phone.strip(),
        address=body.address.strip(),
        is_active=True,
    )
    await s.insert()
    return _store_out(s)


@router.patch("/stores/{store_id}")
async def update_store(store_id: str, body: StoreUpdate, user=Depends(require_admin)):
    if store_id != _admin_store_id(user):
        raise HTTPException(status_code=403, detail="Cannot modify another store")
    s = await Store.get(store_id)
    if not s:
        raise HTTPException(status_code=404, detail="Store not found")
    data = body.model_dump(exclude_none=True)
    for k, v in data.items():
        if isinstance(v, str):
            v = v.strip()
        setattr(s, k, v)
    await s.save()
    return _store_out(s)


@router.post("/stores/{store_id}/branches", status_code=status.HTTP_201_CREATED)
async def create_branch(
    store_id: str,
    body: BranchCreate,
    user=Depends(require_admin),
):
    if store_id != _admin_store_id(user):
        raise HTTPException(status_code=403, detail="Cannot add branches to another store")
    b = Branch(
        store_id=store_id,
        name=body.name.strip(),
        address=body.address.strip(),
        city=body.city.strip(),
        phone=body.phone.strip(),
        manager_name=body.manager_name.strip(),
        is_active=True,
    )
    await b.insert()
    return _branch_out(b)


@router.patch("/branches/{branch_id}")
async def update_branch(branch_id: str, body: BranchUpdate, user=Depends(require_admin)):
    sid = _admin_store_id(user)
    b = await Branch.get(branch_id)
    if not b:
        raise HTTPException(status_code=404, detail="Branch not found")
    if b.store_id != sid:
        raise HTTPException(status_code=403, detail="Cannot modify this branch")
    data = body.model_dump(exclude_none=True)
    for k, v in data.items():
        if isinstance(v, str):
            v = v.strip()
        setattr(b, k, v)
    await b.save()
    return _branch_out(b)
