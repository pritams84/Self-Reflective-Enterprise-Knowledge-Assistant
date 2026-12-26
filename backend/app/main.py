import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from sqlalchemy import select

from app.api.routes.auth import limiter, router as auth_router
from app.api.routes.documents import router as documents_router
from app.api.routes.health import router as health_router
from app.api.routes.history import router as history_router
from app.api.routes.query import router as query_router
from app.core.config import settings
from app.core.exceptions import AppException
from app.core.security import hash_password
from app.database.models import User
from app.database.postgres import SessionLocal
from app.services.document_service import reconcile_stuck_documents


def seed_admin_user() -> None:
    """Idempotently seed the configured admin user on startup."""
    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == settings.admin_email))
        if not existing:
            admin = User(
                username="admin",
                email=settings.admin_email,
                password_hash=hash_password(settings.admin_password),
                role="admin",
                is_active=True,
            )
            db.add(admin)
            db.commit()


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        seed_admin_user()
        reconcile_stuck_documents()
    except Exception:
        pass
    yield


app = FastAPI(
    title="Self-Reflective Enterprise Knowledge Assistant",
    version="0.1.0",
    lifespan=lifespan,
)

app.state.limiter = limiter

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_trace_id(request: Request, call_next):
    request.state.trace_id = request.headers.get("X-Trace-ID") or str(uuid.uuid4())
    response = await call_next(request)
    response.headers["X-Trace-ID"] = request.state.trace_id
    return response


@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc: AppException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "error": {
                "code": exc.code,
                "message": exc.message,
                "trace_id": getattr(request.state, "trace_id", str(uuid.uuid4())),
            },
        },
    )


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, _: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={
            "success": False,
            "error": {
                "code": "RATE_LIMIT_EXCEEDED",
                "message": "Rate limit exceeded. Please try again later.",
                "trace_id": getattr(request.state, "trace_id", str(uuid.uuid4())),
            },
        },
    )


app.include_router(auth_router, prefix="/api/v1")
app.include_router(documents_router, prefix="/api/v1")
app.include_router(query_router, prefix="/api/v1")
app.include_router(history_router, prefix="/api/v1")
app.include_router(health_router, prefix="/api/v1")
