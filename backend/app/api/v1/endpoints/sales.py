import uuid
from fastapi import APIRouter, Depends, Query, HTTPException, Request
from app.schemas.schemas import SaleCreate, SaleResponse, DashboardAnalytics
from app.services import sale_service
from app.core.security import require_authenticated_user, require_manager_or_admin, require_admin
from app.core import rbac

router = APIRouter(prefix="/sales", tags=["Sales"])

def _req_id(request: Request) -> str:
    return request.headers.get("x-request-id", str(uuid.uuid4()))

@router.post("", response_model=SaleResponse, status_code=201)
async def create_sale(
    body: SaleCreate,
    request: Request,
    user=Depends(require_authenticated_user),
):
    await rbac.assert_can_access_branch(user, body.branch_id)
    return await sale_service.create_sale(body, user, _req_id(request))


@router.get("/analytics", response_model=DashboardAnalytics)
async def get_analytics(
    branch_id: str = Query(None),
    user_id: str = Query(None),
    days: int = Query(7),
    start_date: str = Query(None),
    end_date: str = Query(None),
    user=Depends(require_manager_or_admin),
):
    if user["role"] == "manager":
        # If manager specifies a branch, verify they can access it
        if branch_id:
            await rbac.assert_can_access_branch(user, branch_id)
            return await sale_service.get_sales_analytics(
                branch_id=branch_id, user_id=user_id, days=days, 
                start_date=start_date, end_date=end_date
            )
        
        # If no branch specified, show consolidated analytics for ALL their branches
        allowed_branches = user.get("branches") or []
        if not allowed_branches:
            raise HTTPException(status_code=403, detail="Manager has no assigned branches")
            
        return await sale_service.get_sales_analytics(
            branch_ids=allowed_branches, user_id=user_id, days=days, 
            start_date=start_date, end_date=end_date
        )
    
    # Admin logic
    if branch_id:
        await rbac.assert_can_access_branch(user, branch_id)
        return await sale_service.get_sales_analytics(
            branch_id=branch_id, user_id=user_id, days=days, 
            start_date=start_date, end_date=end_date
        )
    
    return await sale_service.get_sales_analytics(
        store_id=user["store_id"], user_id=user_id, days=days, 
        start_date=start_date, end_date=end_date
    )


@router.get("", response_model=list[SaleResponse])
async def list_sales(
    branch_id: str = Query(None),
    user=Depends(require_authenticated_user),
):
    if branch_id:
        await rbac.assert_can_access_branch(user, branch_id)
        return await sale_service.list_sales(branch_id=branch_id)
    
    if user["role"] == "admin":
        return await sale_service.list_sales(store_id=user["store_id"])
    
    # Non-admins: consolidated list for their branches
    allowed = user.get("branches") or []
    if not allowed:
        return []
        
    return await sale_service.list_sales(branch_ids=allowed)
