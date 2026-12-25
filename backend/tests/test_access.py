"""Authentication and role checks that don't need a database."""
import asyncio
from datetime import timedelta

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.core.rbac import assert_rollback_allowed
from app.core.security import create_access_token, hash_password, verify_password
from main import app

# Not used as a context manager, so the app's startup (and MongoDB) is skipped.
client = TestClient(app)


def auth(role, **kwargs):
    token = create_access_token({"sub": "u1", "name": "Test", "role": role}, **kwargs)
    return {"Authorization": f"Bearer {token}"}


def test_health():
    assert client.get("/health").json()["status"] == "ok"


def test_password_hashing():
    hashed = hash_password("s3cret")
    assert hashed != "s3cret"
    assert verify_password("s3cret", hashed)
    assert not verify_password("wrong", hashed)


@pytest.mark.parametrize(
    ("headers", "status"),
    [
        ({}, 401),
        ({"Authorization": "Bearer not-a-token"}, 401),
        (auth("admin", expires_delta=timedelta(minutes=-1)), 401),
        (auth("staff"), 403),
        (auth("manager"), 403),
    ],
)
def test_admin_endpoint_rejects_other_callers(headers, status):
    assert client.get("/api/v1/auth/users-debug", headers=headers).status_code == status


def test_staff_cannot_roll_back():
    with pytest.raises(HTTPException) as error:
        asyncio.run(assert_rollback_allowed({"user_id": "u1", "role": "staff"}, "request-1"))
    assert error.value.status_code == 403
