import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app


def _register_and_login(client: TestClient, prefix: str) -> tuple[str, str]:
    email = f"{prefix}_{uuid.uuid4().hex[:8]}@example.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={"username": prefix, "email": email, "password": "StrongPassword123"},
    )
    assert reg.status_code == 200
    user_id = reg.json()["data"]["user_id"]

    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    )
    assert login.status_code == 200
    return user_id, login.json()["data"]["access_token"]


def test_upload_validation_rejects_spoofed_pdf():
    client = TestClient(app)
    _, token = _register_and_login(client, "val")

    resp = client.post(
        "/api/v1/documents/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("fake.pdf", b"not a real pdf", "application/pdf")},
    )
    assert resp.status_code == 415


def test_upload_ingest_rbac_and_delete():
    client = TestClient(app)
    owner_id, owner_token = _register_and_login(client, "owner")
    other_id, other_token = _register_and_login(client, "other")

    content = b"Employees receive 24 annual leaves per year.\n" * 5

    with patch("app.ingestion.pipeline.embed_texts", side_effect=lambda texts: [[0.1] * 768 for _ in texts]):
        up = client.post(
            "/api/v1/documents/upload",
            headers={"Authorization": f"Bearer {owner_token}"},
            files={"file": ("hr_policy.txt", content, "text/plain")},
            data={"visibility": "private"},
        )
        assert up.status_code == 202
        doc_id = up.json()["data"]["document_id"]

        # Duplicate upload by same owner -> 409 Conflict
        dup = client.post(
            "/api/v1/documents/upload",
            headers={"Authorization": f"Bearer {owner_token}"},
            files={"file": ("hr_policy.txt", content, "text/plain")},
        )
        assert dup.status_code == 409

    # Verify ingestion completed
    status_resp = client.get(
        f"/api/v1/documents/{doc_id}/status",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert status_resp.status_code == 200
    assert status_resp.json()["data"]["status"] == "COMPLETED"
    assert status_resp.json()["data"]["total_chunks"] >= 1

    # Other user cannot read private doc -> 403
    forbidden = client.get(
        f"/api/v1/documents/{doc_id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert forbidden.status_code == 403

    # Owner grants READ permission to other user
    grant = client.post(
        f"/api/v1/documents/{doc_id}/permissions",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"user_id": other_id, "permission": "READ"},
    )
    assert grant.status_code == 200

    # Other user can now read, but still cannot DELETE
    allowed = client.get(
        f"/api/v1/documents/{doc_id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert allowed.status_code == 200

    no_del = client.delete(
        f"/api/v1/documents/{doc_id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert no_del.status_code == 403

    # Owner deletes document
    deleted = client.delete(
        f"/api/v1/documents/{doc_id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert deleted.status_code == 200

    # Gone after deletion
    gone = client.get(
        f"/api/v1/documents/{doc_id}",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert gone.status_code == 404
