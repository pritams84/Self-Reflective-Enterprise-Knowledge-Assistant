import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app


def test_register_rejects_client_role():
    client = TestClient(app)
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "username": "attacker",
            "email": f"attacker_{uuid.uuid4().hex[:8]}@example.com",
            "password": "StrongPassword123",
            "role": "admin",
        },
    )
    assert resp.status_code == 422


def test_register_login_me_flow():
    client = TestClient(app)
    email = f"pritam_{uuid.uuid4().hex[:8]}@example.com"

    reg = client.post(
        "/api/v1/auth/register",
        json={"username": "pritam", "email": email, "password": "StrongPassword123"},
    )
    assert reg.status_code == 200
    assert reg.json()["data"]["role"] == "employee"

    dup = client.post(
        "/api/v1/auth/register",
        json={"username": "pritam", "email": email, "password": "StrongPassword123"},
    )
    assert dup.status_code == 409

    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    )
    assert login.status_code == 200
    token = login.json()["data"]["access_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["data"]["email"] == email


def test_me_requires_auth():
    client = TestClient(app)
    resp = client.get("/api/v1/auth/me")
    assert resp.status_code == 401


def test_health_503_when_qdrant_down():
    client = TestClient(app)
    with patch("app.api.routes.health.get_qdrant_client", side_effect=RuntimeError("down")):
        resp = client.get("/api/v1/health")
    assert resp.status_code == 503
    assert resp.json()["error"]["code"] == "DEPENDENCY_UNAVAILABLE"
