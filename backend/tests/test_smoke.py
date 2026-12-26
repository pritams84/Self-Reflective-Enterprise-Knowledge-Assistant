from fastapi.testclient import TestClient

from app.main import app


def test_health_smoke():
    client = TestClient(app)
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["api"] == "healthy"
    assert "trace_id" in body
