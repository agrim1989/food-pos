from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from app.models.sale import Sale
from app.schemas.schemas import (
    SaleCreate, DashboardAnalytics, SalesAnalyticsSummary, 
    SaleResponse, TopItem, PaymentMethodSummary, CategorySummary
)


async def create_sale(sale_in: SaleCreate, user: dict, request_id: str) -> Sale:
    from app.models.audit_log import AuditLog, ActionType, EntityType
    from app.repositories.audit_log_repository import create_audit_log

    sale = Sale(
        **sale_in.model_dump(),
        store_id=user["store_id"],
        user_id=user["user_id"],
        user_name=user["user_name"],
        created_at=datetime.utcnow()
    )
    await sale.insert()

    # Log the activity
    await create_audit_log(AuditLog(
        user_id=user["user_id"],
        user_name=user["user_name"],
        branch_id=sale.branch_id,
        store_id=sale.store_id,
        action=ActionType.CREATE,
        entity_type=EntityType.SALE,
        entity_id=str(sale.id),
        item_id=str(sale.id),
        changes=[],
        request_id=request_id
    ))

    return sale


async def get_sales_analytics(
    branch_id: Optional[str] = None, 
    branch_ids: Optional[List[str]] = None,
    store_id: Optional[str] = None, 
    user_id: Optional[str] = None,
    days: int = 7,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> DashboardAnalytics:
    if start_date:
        # User picked a custom date range
        s_dt = datetime.strptime(start_date, "%Y-%m-%d")
        if end_date:
            e_dt = datetime.strptime(end_date, "%Y-%m-%d") + timedelta(days=1)
        else:
            e_dt = s_dt + timedelta(days=1)
        query: Dict[str, Any] = {"created_at": {"$gte": s_dt, "$lt": e_dt}}
    else:
        # Default 'last N days' logic
        s_dt = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days-1)
        query: Dict[str, Any] = {"created_at": {"$gte": s_dt}}
    
    if branch_id:
        query["branch_id"] = branch_id
    elif branch_ids:
        query["branch_id"] = {"$in": branch_ids}
    elif store_id:
        query["store_id"] = store_id
        
    if user_id:
        query["user_id"] = user_id
        
    sales = await Sale.find(query).sort("-created_at").to_list()
    
    total_revenue = sum(sale.total_amount for sale in sales)
    total_orders = len(sales)
    
    # Simple daily aggregation
    daily_data: Dict[str, Dict[str, Any]] = {}
    
    # Initialize with all days in range to show zero-sale days
    for i in range(days):
        d = (datetime.utcnow() - timedelta(days=i)).strftime("%Y-%m-%d")
        daily_data[d] = {"total_sales": 0.0, "order_count": 0}

    for sale in sales:
        day_str = sale.created_at.strftime("%Y-%m-%d")
        if day_str in daily_data:
            daily_data[day_str]["total_sales"] += sale.total_amount
            daily_data[day_str]["order_count"] += 1
        
    daily_sales = [
        SalesAnalyticsSummary(date=d, total_sales=round(v["total_sales"], 2), order_count=v["order_count"])
        for d, v in sorted(daily_data.items())
    ]

    # Top Items
    item_stats: Dict[str, Dict[str, Any]] = {}
    for s in sales:
        for item in (s.items or []):
            inm = item.item_name
            if inm not in item_stats:
                item_stats[inm] = {"q": 0, "r": 0.0}
            item_stats[inm]["q"] += item.quantity
            item_stats[inm]["r"] += item.total_price
            
    top_items = [
        TopItem(name=k, quantity=v["q"], revenue=round(float(v["r"]), 2))
        for k, v in sorted(item_stats.items(), key=lambda x: x[1]["r"], reverse=True)[:5]
    ]
    
    # Payment breakdown
    pay_stats: Dict[str, Dict[str, Any]] = {}
    for s in sales:
        pm = s.payment_method or "cash"
        if pm not in pay_stats:
            pay_stats[pm] = {"c": 0, "r": 0.0}
        pay_stats[pm]["c"] += 1
        pay_stats[pm]["r"] += s.total_amount
        
    payment_breakdown = [
        PaymentMethodSummary(method=k, count=v["c"], revenue=round(float(v["r"]), 2))
        for k, v in pay_stats.items()
    ]
    
    # Category breakdown
    cat_stats: Dict[str, Dict[str, Any]] = {}
    for s in sales:
        for item in (s.items or []):
            cat = item.item_category or "Other"
            if cat not in cat_stats:
                cat_stats[cat] = {"c": 0, "r": 0.0}
            cat_stats[cat]["c"] += item.quantity
            cat_stats[cat]["r"] += item.total_price
            
    category_breakdown = [
        CategorySummary(category=k, count=v["c"], revenue=round(float(v["r"]), 2))
        for k, v in cat_stats.items()
    ]
    
    # Recent sales (mapped to Response schemas)
    recent_responses = []
    for s in sales[:10]:
        recent_responses.append(SaleResponse.model_validate(s))
    
    return DashboardAnalytics(
        total_revenue=round(float(total_revenue), 2),
        total_orders=total_orders,
        daily_sales=daily_sales,
        top_items=top_items,
        category_breakdown=category_breakdown,
        payment_breakdown=payment_breakdown,
        recent_sales=recent_responses
    )

async def list_sales(branch_id: Optional[str] = None, branch_ids: Optional[List[str]] = None, store_id: Optional[str] = None, limit: int = 50) -> List[Sale]:
    query: Dict[str, Any] = {}
    if branch_id:
        query["branch_id"] = branch_id
    elif branch_ids:
        query["branch_id"] = {"$in": branch_ids}
    elif store_id:
        query["store_id"] = store_id
        
    return await Sale.find(query).sort("-created_at").limit(limit).to_list()
