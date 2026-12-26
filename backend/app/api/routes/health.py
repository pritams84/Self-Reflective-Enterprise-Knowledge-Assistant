import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.core.config import settings
from app.database.postgres import SessionLocal
from app.database.qdrant import get_qdrant_client

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check(request: Request) -> JSONResponse:
    """Check PostgreSQL, Qdrant, and Ollama availability."""
    status = {
        "api": "healthy",
        "postgresql": "unhealthy",
        "qdrant": "unhealthy",
        "llm_provider": "unhealthy",
    }

    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
        status["postgresql"] = "healthy"
    except Exception:
        pass

    try:
        get_qdrant_client().get_collections()
        status["qdrant"] = "healthy"
    except Exception:
        pass

    try:
        provider = settings.llm_provider.lower().strip()
        if provider in ("groq", "openrouter"):
            from app.rag.ollama_client import get_openai_compat_base_url

            base_url = get_openai_compat_base_url()
            if settings.llm_api_key and base_url:
                resp = httpx.get(
                    f"{base_url}/models",
                    headers={"Authorization": f"Bearer {settings.llm_api_key}"},
                    timeout=3.0,
                )
                if resp.status_code == 200:
                    status["llm_provider"] = "healthy"
        else:
            resp = httpx.get(f"{settings.ollama_base_url}/api/tags", timeout=3.0)
            if resp.status_code == 200:
                status["llm_provider"] = "healthy"
    except Exception:
        pass

    all_healthy = all(v == "healthy" for v in status.values())
    if all_healthy:
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "message": "System is healthy",
                "trace_id": request.state.trace_id,
                "data": status,
            },
        )

    return JSONResponse(
        status_code=503,
        content={
            "success": False,
            "error": {
                "code": "DEPENDENCY_UNAVAILABLE",
                "message": "One or more core dependencies are unavailable",
                "trace_id": request.state.trace_id,
                "details": status,
            },
        },
    )
