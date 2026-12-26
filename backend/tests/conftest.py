import pytest

from app.api.routes.auth import limiter


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    """Reset in-memory slowapi rate limits between tests."""
    limiter._storage.reset()
    yield
