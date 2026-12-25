from app.services.diff_service import diff_dicts


def test_reports_only_changed_attributes():
    changes = diff_dicts({"name": "Burger", "price": 149}, {"name": "Burger", "price": 199})
    assert [(c.attribute, c.old_value, c.new_value) for c in changes] == [("price", 149, 199)]


def test_ignores_bookkeeping_fields():
    old = {"id": "1", "updated_at": "monday", "is_deleted": False}
    new = {"id": "2", "updated_at": "tuesday", "is_deleted": True}
    assert diff_dicts(old, new) == []


def test_nested_properties_are_one_change():
    old = {"properties": [{"key": "Size", "value": "Regular"}]}
    new = {"properties": [{"key": "Size", "value": "Large"}, {"key": "Spice", "value": "Hot"}]}
    assert [c.attribute for c in diff_dicts(old, new)] == ["properties"]


def test_key_order_is_not_a_change():
    assert diff_dicts({"p": {"a": 1, "b": 2}}, {"p": {"b": 2, "a": 1}}) == []
