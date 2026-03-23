from datetime import datetime
from typing import Any, Optional
from pymongo import DESCENDING
from app.models.audit_log import AuditLog, ActionType, AttributeChange
from app.schemas.schemas import ActivityFeedEntry, ActivityVariantSummary, PaginatedResponse
from app.core.config import settings


# ─── Write helpers ─────────────────────────────────────────────────────────────

async def create_audit_log(log: AuditLog) -> AuditLog:
    return await log.insert()


async def create_many_audit_logs(logs: list[AuditLog]) -> list[AuditLog]:
    """Batch insert — ~3-5× faster than looping individual inserts."""
    if not logs:
        return []
    return await AuditLog.insert_many(logs)


# ─── Read helpers ──────────────────────────────────────────────────────────────

async def get_entity_history(
    entity_id: str, page: int = 1, limit: int = 20
) -> PaginatedResponse:
    skip = (page - 1) * limit
    query = AuditLog.find({"entity_id": entity_id})
    total = await query.count()
    docs = await query.sort(-AuditLog.timestamp).skip(skip).limit(limit).to_list()
    return PaginatedResponse(
        data=[_log_to_dict(d) for d in docs],
        total=total,
        page=page,
        limit=limit,
        total_pages=max(1, -(-total // limit)),
    )


async def get_logs_by_request_id(request_id: str) -> list[AuditLog]:
    """Used by rollback — fetch all logs for a single request, oldest-first."""
    return await AuditLog.find({"request_id": request_id}).sort(+AuditLog.timestamp).to_list()


# ─── Activity Feed — aggregation pipeline ────────────────────────────────────

FIVE_MIN_MS = settings.ACTIVITY_WINDOW_SECONDS * 1000


async def get_activity_feed(
    branch_id: Optional[str] = None,
    user_id: Optional[str] = None,
    item_id: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
) -> PaginatedResponse:
    limit = min(limit, 100)
    skip = (page - 1) * limit

    # ── Stage 1 : match ────────────────────────────────────────────────────────
    match_filter: dict[str, Any] = {}
    if user_id:
        match_filter["user_id"] = user_id
    if item_id:
        match_filter["item_id"] = item_id
    
    if branch_id:
        from app.models.item import Item
        branch_items = await Item.find({"branch_id": branch_id, "is_deleted": False}).to_list()
        branch_item_ids = [str(i.id) for i in branch_items]
        # Match if branch_id matches OR if item_id belongs to the branch
        match_filter["$or"] = [
            {"branch_id": branch_id},
            {"item_id": {"$in": branch_item_ids}}
        ]

    # ── Pipeline ───────────────────────────────────────────────────────────────
    pipeline: list[dict] = [
        {"$match": match_filter},

        # ── Stage 2 : compute 5-min time bucket ───────────────────────────────
        {
            "$addFields": {
                "time_bucket": {
                    "$subtract": [
                        {"$toLong": "$timestamp"},
                        {"$mod": [{"$toLong": "$timestamp"}, FIVE_MIN_MS]},
                    ]
                }
            }
        },

        # ── Stage 3 : group by (user_id, item_id, entity_type, time_bucket) ────────────────
        {
            "$group": {
                "_id": {
                    "user_id":     "$user_id",
                    "item_id":     "$item_id",
                    "entity_type": "$entity_type",
                    "time_bucket": "$time_bucket",
                },
                "user_name":    {"$first": "$user_name"},
                "actions":      {"$addToSet": "$action"},
                "window_start": {"$min": "$timestamp"},
                "window_end":   {"$max": "$timestamp"},
                "item_change_docs": {
                    "$push": {
                        "$cond": [
                            {"$eq": ["$entity_type", "Item"]},
                            {"changes": "$changes"},
                            "$$REMOVE",
                        ]
                    }
                },
                "variant_change_docs": {
                    "$push": {
                        "$cond": [
                            {"$eq": ["$entity_type", "Variant"]},
                            {"variant_id": "$entity_id", "changes": "$changes"},
                            "$$REMOVE",
                        ]
                    }
                },
                # For Sales, we might want to collect the total amount if we logged it
                "sale_docs": {
                    "$push": {
                        "$cond": [
                            {"$eq": ["$entity_type", "Sale"]},
                            {"changes": "$changes"},
                            "$$REMOVE",
                        ]
                    }
                }
            }
        },

        # ── Stage 4 : hydrate item name ───────────────────────────────────────
        {
            "$lookup": {
                "from": "items",
                "let":  {"iid": {"$toObjectId": "$_id.item_id"}},
                "pipeline": [
                    {"$match": {"$expr": {"$eq": ["$_id", "$$iid"]}}},
                    {"$project": {"name": 1}},
                ],
                "as": "item_doc",
            }
        },
        {
            "$addFields": {
                "item_name": {
                    "$switch": {
                        "branches": [
                            { "case": { "$eq": ["$_id.entity_type", "Sale"] }, "then": "Sale Transaction" },
                            { "case": { "$eq": ["$_id.entity_type", "Other"] }, "then": "Other Activity" }
                        ],
                        "default": { "$ifNull": [{"$first": "$item_doc.name"}, "Unknown Item"] }
                    }
                }
            }
        },

        # ── Stage 5 : hydrate variant names ──────────────────────────────────
        {
            "$addFields": {
                "variant_object_ids": {
                    "$map": {
                        "input": "$variant_change_docs",
                        "as": "vc",
                        "in": {
                           "$cond": [
                               { "$eq": [ { "$type": "$$vc.variant_id" }, "string" ] },
                               { "$toObjectId": "$$vc.variant_id" },
                               "$$REMOVE"
                           ]
                        },
                    }
                }
            }
        },
        {
            "$lookup": {
                "from": "variants",
                "let":  {"vids": "$variant_object_ids"},
                "pipeline": [
                    {"$match": {"$expr": {"$in": ["$_id", "$$vids"]}}},
                    {"$project": {"variant_name": 1}},
                ],
                "as": "variant_docs",
            }
        },

        # ── Stage 6 : flatten item_changes ──────────────────────────────
        {
            "$addFields": {
                "item_changes": {
                    "$reduce": {
                        "input":        { "$concatArrays": ["$item_change_docs", "$sale_docs"] },
                        "initialValue": [],
                        "in":           {"$concatArrays": ["$$value", { "$ifNull": ["$$this.changes", []] }]},
                    }
                }
            }
        },

        # ── Stage 7 : enrich variant_changes ───────────────────────
        {
            "$addFields": {
                "variant_changes": {
                    "$map": {
                        "input": "$variant_change_docs",
                        "as":    "vc",
                        "in": {
                            "variant_id": "$$vc.variant_id",
                            "variant_name": {
                                "$ifNull": [
                                    {
                                        "$first": {
                                            "$map": {
                                                "input": {
                                                    "$filter": {
                                                        "input": "$variant_docs",
                                                        "as":    "vd",
                                                        "cond":  {
                                                            "$eq": [
                                                                "$$vd._id",
                                                                {"$toObjectId": "$$vc.variant_id"},
                                                            ]
                                                        },
                                                    }
                                                },
                                                "as": "m",
                                                "in": "$$m.variant_name",
                                            }
                                        }
                                    },
                                    "Unknown Variant",
                                ]
                            },
                            "changes": "$$vc.changes",
                        },
                    }
                }
            }
        },

        # ── Stage 8 : project final shape ────────────────────────────────────
        {
            "$project": {
                "_id":             0,
                "group_key": {
                    "$concat": [
                        "$_id.user_id", "_",
                        {"$toString": "$_id.item_id"}, "_",
                        {"$toString": "$_id.entity_type"}, "_",
                        {"$toString": "$_id.time_bucket"},
                    ]
                },
                "user_id":         "$_id.user_id",
                "user_name":       1,
                "actions":         1,
                "item_id":         "$_id.item_id",
                "entity_type":     "$_id.entity_type",
                "item_name":       1,
                "window_start":    1,
                "window_end":      1,
                "item_changes":    1,
                "variant_changes": 1,
            }
        },

        {"$sort": {"window_end": DESCENDING}},

        # ── Stage 9 : paginate in one round-trip ─────────────────────────────
        {
            "$facet": {
                "data":  [{"$skip": skip}, {"$limit": limit}],
                "count": [{"$count": "total"}],
            }
        },
    ]

    result = await AuditLog.aggregate(pipeline).to_list()
    raw = result[0] if result else {"data": [], "count": []}
    total = (raw.get("count") or [{}])[0].get("total", 0)

    entries: list[ActivityFeedEntry] = []
    for doc in raw.get("data", []):
        entries.append(_build_feed_entry(doc))

    return PaginatedResponse(
        data=[e.model_dump() for e in entries],
        total=total,
        page=page,
        limit=limit,
        total_pages=max(1, -(-total // limit)),
    )


# ─── Internal helpers ──────────────────────────────────────────────────────────

def _log_to_dict(doc: AuditLog) -> dict:
    d = doc.model_dump()
    d["id"] = str(doc.id)
    return d


def _build_feed_entry(raw: dict) -> ActivityFeedEntry:
    actions: list[str] = raw.get("actions", [])
    # Priority: CREATE > DELETE > UPDATE
    if "CREATE" in actions:
        action = ActionType.CREATE
    elif "DELETE" in actions:
        action = ActionType.DELETE
    else:
        action = ActionType.UPDATE

    item_changes = [AttributeChange(**c) for c in (raw.get("item_changes") or [])]
    variant_changes = [
        ActivityVariantSummary(
            variant_id=str(vc.get("variant_id", "")),
            variant_name=vc.get("variant_name", "Unknown Variant"),
            changes=[AttributeChange(**c) for c in (vc.get("changes") or [])],
        )
        for vc in (raw.get("variant_changes") or [])
    ]

    summary = _build_summary(
        raw.get("user_name", "Someone"),
        action,
        raw.get("item_name", "Unknown Item"),
        item_changes,
        variant_changes,
        entity_type=str(raw.get("entity_type", "Item"))
    )

    return ActivityFeedEntry(
        group_key=raw.get("group_key", ""),
        user_id=str(raw.get("user_id", "")),
        user_name=raw.get("user_name", ""),
        action=action,
        entity_type=str(raw.get("entity_type", "Item")),
        item_id=str(raw.get("item_id", "")),
        item_name=raw.get("item_name", "Unknown Item"),
        window_start=raw["window_start"],
        window_end=raw["window_end"],
        item_changes=item_changes,
        variant_changes=variant_changes,
        summary=summary,
    )


def _build_summary(
    user_name: str,
    action: ActionType,
    item_name: str,
    item_changes: list[AttributeChange],
    variant_changes: list[ActivityVariantSummary],
    entity_type: str = "Item"
) -> str:
    """
    Produces strings like:
      "John processed a sale transaction"
      "John updated selling_price of Chicken Burger"
    """
    if entity_type == "Sale":
        return f"{user_name} processed a sale transaction"
    if entity_type == "Other":
        return f"{user_name} performed an activity"

    verb = {"CREATE": "created", "DELETE": "deleted", "UPDATE": "updated"}[action.value]
    if action != ActionType.UPDATE:
        return f"{user_name} {verb} {item_name}"

    changed_attrs: set[str] = set()
    for c in item_changes:
        changed_attrs.add(c.attribute)
    for vc in variant_changes:
        for c in vc.changes:
            changed_attrs.add(c.attribute)

    attr_str = " and ".join(sorted(changed_attrs)) if changed_attrs else "fields"

    variant_names = [vc.variant_name for vc in variant_changes if vc.variant_name]
    if variant_names:
        return f"{user_name} updated {attr_str} of {item_name} ({', '.join(variant_names)})"

    return f"{user_name} updated {attr_str} of {item_name}"
