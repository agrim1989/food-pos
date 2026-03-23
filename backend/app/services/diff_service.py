from typing import Any
from app.models.audit_log import AttributeChange

_EXCLUDE = {"id", "_id", "__v", "created_at", "updated_at", "is_deleted", "revision_id"}


def diff_dicts(
    old: dict[str, Any],
    new: dict[str, Any],
    exclude: set[str] = _EXCLUDE,
) -> list[AttributeChange]:
    """
    Returns a list of AttributeChange for every key whose value differs.

    Arrays and nested objects are compared by JSON-equivalent equality so that
    variant `properties` lists surface as a single change entry rather than
    per-element noise.
    """
    import json

    changes: list[AttributeChange] = []
    all_keys = set(old.keys()) | set(new.keys())

    for key in all_keys:
        if key in exclude:
            continue
        old_val = old.get(key)
        new_val = new.get(key)

        # Use JSON comparison for structural equality
        if json.dumps(old_val, default=str, sort_keys=True) != json.dumps(new_val, default=str, sort_keys=True):
            changes.append(AttributeChange(attribute=key, old_value=old_val, new_value=new_val))

    return changes


def model_to_dict(doc) -> dict[str, Any]:
    """Convert a Beanie document to a plain dict suitable for diffing."""
    raw = doc.model_dump()
    # Normalise ObjectId / PydanticObjectId to string
    if "id" in raw and raw["id"] is not None:
        raw["id"] = str(raw["id"])
    return raw
