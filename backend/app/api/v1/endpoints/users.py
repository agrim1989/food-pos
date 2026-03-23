from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core import rbac
from app.core.security import (
    hash_password,
    is_superuser_role,
    require_admin,
    require_authenticated_user,
    require_manager_or_admin,
)
from app.models.branch import Branch
from app.models.user import User
from app.schemas.schemas import (
    BranchTeamSummary,
    UserCreate,
    UserResponse,
    UserRosterEntry,
    UserUpdate,
)

router = APIRouter(prefix="/users", tags=["Users"])


def _oid(s: str) -> ObjectId:
    try:
        return ObjectId(s)
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid id format")


def _to_response(u: User) -> UserResponse:
    return UserResponse(
        id=str(u.id),
        username=u.username,
        full_name=u.full_name,
        email=u.email,
        role=u.role,
        store_id=u.store_id,
        allowed_branch_ids=u.allowed_branch_ids or [],
        is_active=u.is_active,
        created_at=u.created_at,
    )


async def _ensure_branches_belong_to_store(store_id: str, branch_ids: list[str]) -> None:
    if not branch_ids or not store_id:
        return
    oids = [_oid(b) for b in branch_ids]
    found = await Branch.find({"store_id": store_id, "_id": {"$in": oids}}).count()
    if found != len(branch_ids):
        raise HTTPException(status_code=400, detail="One or more branch IDs are invalid for this store")


def _manager_covers_branches(manager_branches: list[str], target_branches: list[str]) -> bool:
    """True if every branch assigned to the target is within the manager's scope."""
    if not target_branches:
        return False
    return set(target_branches).issubset(set(manager_branches))


def _manager_may_manage_target(actor: dict, target: User) -> bool:
    """Managers may manage staff or peer managers in their store when branch scope is a subset of theirs."""
    if is_superuser_role(actor.get("role", "")):
        return True
    if actor.get("role") != "manager":
        return False
    if target.role not in ("staff", "manager"):
        return False
    if target.store_id != actor.get("store_id"):
        return False
    mb = actor.get("branches") or []
    return _manager_covers_branches(mb, target.allowed_branch_ids or [])


def _user_visible_to_branch_manager(actor: dict, u: User) -> bool:
    """Branch managers only see themselves plus staff/managers whose branch assignment lies entirely in their branches."""
    if str(u.id) == actor.get("user_id"):
        return True
    if u.role == "admin":
        return False
    if u.role not in ("staff", "manager"):
        return False
    if (u.store_id or "") != (actor.get("store_id") or ""):
        return False
    mb = actor.get("branches") or []
    return _manager_covers_branches(mb, u.allowed_branch_ids or [])


async def _load_user(user_id: str) -> User:
    uid = _oid(user_id)
    u = await User.find_one({"_id": uid})
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    return u


def _assigned_to_branch(u: User, branch_id: str) -> bool:
    return branch_id in (u.allowed_branch_ids or [])


def _to_roster_entry(u: User) -> UserRosterEntry:
    return UserRosterEntry(
        id=str(u.id),
        username=u.username,
        role=u.role,
        allowed_branch_ids=u.allowed_branch_ids or [],
        is_active=u.is_active,
    )


@router.get("/branch-summary", response_model=BranchTeamSummary)
async def branch_team_summary(
    branch_id: str = Query(..., description="Branch to summarize"),
    actor: dict = Depends(require_authenticated_user),
):
    await rbac.assert_can_access_branch(actor, branch_id)
    store_id = actor.get("store_id") or ""
    if not store_id:
        raise HTTPException(status_code=400, detail="User has no store assigned")

    users = await User.find({"store_id": store_id}).to_list()
    staff_count = 0
    manager_count = 0
    for u in users:
        if not u.is_active or u.role not in ("staff", "manager"):
            continue
        if not _assigned_to_branch(u, branch_id):
            continue
        if u.role == "staff":
            staff_count += 1
        else:
            manager_count += 1
    return BranchTeamSummary(
        branch_id=branch_id,
        staff_count=staff_count,
        manager_count=manager_count,
    )


@router.get("/branch-roster")
async def branch_roster(
    branch_id: str = Query(..., description="Branch roster"),
    actor: dict = Depends(require_manager_or_admin),
):
    """Admin: full UserResponse for users on this branch. Manager: slim UserRosterEntry only."""
    await rbac.assert_can_access_branch(actor, branch_id)
    store_id = actor.get("store_id") or ""
    if not store_id:
        raise HTTPException(status_code=400, detail="User has no store assigned")

    users = await User.find({"store_id": store_id}).sort("+username").to_list()
    out_full: list[UserResponse] = []
    out_slim: list[UserRosterEntry] = []

    for u in users:
        if u.role not in ("staff", "manager") or not _assigned_to_branch(u, branch_id):
            continue
        if is_superuser_role(actor.get("role", "")):
            out_full.append(_to_response(u))
            continue
        if str(u.id) == actor.get("user_id") or _user_visible_to_branch_manager(actor, u):
            out_slim.append(_to_roster_entry(u))

    if is_superuser_role(actor.get("role", "")):
        return out_full
    return out_slim


@router.get("", response_model=list[UserResponse])
async def list_users(actor: dict = Depends(require_admin)):
    store_id = actor.get("store_id") or ""
    if not store_id:
        raise HTTPException(status_code=400, detail="User has no store assigned")
    users = await User.find({"store_id": store_id}).sort("+username").to_list()
    return [_to_response(u) for u in users]


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(body: UserCreate, actor: dict = Depends(require_manager_or_admin)):
    store_id = actor.get("store_id") or ""
    if not store_id:
        raise HTTPException(status_code=400, detail="User has no store assigned")

    actor_role = actor.get("role", "staff")
    role = body.role.strip().lower()
    if actor_role == "manager":
        if role not in ("staff", "manager"):
            raise HTTPException(
                status_code=403,
                detail="Managers can only create staff or manager users",
            )
        if not _manager_covers_branches(actor.get("branches") or [], body.allowed_branch_ids):
            raise HTTPException(
                status_code=403,
                detail="Branch assignment must be within your managed branches",
            )
    else:
        if role not in ("admin", "manager", "staff"):
            raise HTTPException(status_code=400, detail="Invalid role")

    uname = body.username.lower().strip()
    if await User.find_one({"username": uname}):
        raise HTTPException(status_code=409, detail="Username already taken")

    await _ensure_branches_belong_to_store(store_id, body.allowed_branch_ids)

    if role == "admin":
        allowed: list[str] = []
    elif role == "manager" and not body.allowed_branch_ids:
        raise HTTPException(status_code=400, detail="Managers require at least one branch")
    elif role == "staff" and not body.allowed_branch_ids:
        raise HTTPException(status_code=400, detail="Staff require at least one branch")
    else:
        allowed = body.allowed_branch_ids

    user = User(
        username=uname,
        hashed_password=hash_password(body.password),
        full_name=body.full_name.strip(),
        email=body.email.strip(),
        role=role,
        store_id=store_id,
        allowed_branch_ids=allowed,
        is_active=True,
    )
    await user.insert()
    return _to_response(user)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: str,
    body: UserUpdate,
    actor: dict = Depends(require_manager_or_admin),
):
    store_id = actor.get("store_id") or ""
    target = await _load_user(user_id)
    if (target.store_id or "") != store_id:
        raise HTTPException(status_code=404, detail="User not found")

    is_self = str(target.id) == actor.get("user_id")
    if is_self:
        if body.role is not None and body.role.strip().lower() != target.role:
            raise HTTPException(status_code=400, detail="Cannot change your own role")
        if body.is_active is False:
            raise HTTPException(status_code=400, detail="Cannot deactivate your own account")
        if body.allowed_branch_ids is not None:
            raise HTTPException(status_code=400, detail="Cannot change your own branch assignment")
    elif not _manager_may_manage_target(actor, target):
        raise HTTPException(status_code=403, detail="Not allowed to modify this user")

    actor_is_admin = is_superuser_role(actor.get("role", ""))

    if body.role is not None:
        new_role = body.role.strip().lower()
        if new_role not in ("admin", "manager", "staff"):
            raise HTTPException(status_code=400, detail="Invalid role")
        if not actor_is_admin:
            raise HTTPException(status_code=403, detail="Only admins can change roles")
        target.role = new_role
        if new_role == "admin":
            target.allowed_branch_ids = []
        elif new_role in ("manager", "staff") and body.allowed_branch_ids is None and not (target.allowed_branch_ids or []):
            raise HTTPException(status_code=400, detail="Assign at least one branch when setting this role")

    if body.full_name is not None:
        target.full_name = body.full_name.strip()
    if body.email is not None:
        target.email = body.email.strip()
    if body.password is not None:
        target.hashed_password = hash_password(body.password)

    branches = body.allowed_branch_ids
    if branches is not None:
        await _ensure_branches_belong_to_store(store_id or "", branches)
        if not actor_is_admin:
            if not _manager_covers_branches(actor.get("branches") or [], branches):
                raise HTTPException(
                    status_code=403,
                    detail="Branch assignment must be within your managed branches",
                )
        if target.role == "admin":
            target.allowed_branch_ids = []
        elif target.role in ("manager", "staff") and not branches:
            raise HTTPException(status_code=400, detail="At least one branch is required for this role")
        else:
            target.allowed_branch_ids = branches

    if body.is_active is not None:
        if is_self and body.is_active is False:
            raise HTTPException(status_code=400, detail="Cannot deactivate your own account")
        elif not is_self and not actor_is_admin and not _manager_may_manage_target(actor, target):
            raise HTTPException(status_code=403, detail="Not allowed to change activation for this user")
        target.is_active = body.is_active

    await target.save()
    return _to_response(target)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(user_id: str, actor: dict = Depends(require_manager_or_admin)):
    """Soft-delete (deactivate). Admins may deactivate any other user; managers staff/managers in branch scope."""
    store_id = actor.get("store_id") or ""
    target = await _load_user(user_id)
    if (target.store_id or "") != store_id:
        raise HTTPException(status_code=404, detail="User not found")
    if str(target.id) == actor.get("user_id"):
        raise HTTPException(status_code=400, detail="Cannot delete your own account")

    actor_is_admin = is_superuser_role(actor.get("role", ""))
    if not actor_is_admin and not _manager_may_manage_target(actor, target):
        raise HTTPException(status_code=403, detail="Not allowed to delete this user")

    target.is_active = False
    await target.save()
    return None
