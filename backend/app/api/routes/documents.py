import uuid
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Query, Request, UploadFile
from fastapi.responses import JSONResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.api.routes.auth import limiter
from app.core.config import settings
from app.core.exceptions import AppException
from app.database.models import Document, DocumentPermission, User
from app.database.postgres import get_db
from app.ingestion.pipeline import run_ingestion_pipeline
from app.schemas.documents import PermissionGrantRequest
from app.services.document_service import (
    assert_can_read,
    assert_is_admin_of_doc,
    purge_document_vectors_and_file,
    save_uploaded_file,
    validate_upload,
)

router = APIRouter(prefix="/documents", tags=["documents"])


@router.post("/upload", status_code=202)
@limiter.limit(settings.rate_limit_upload)
async def upload_document(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    visibility: str = Form(default="private"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JSONResponse:
    if visibility not in ("private", "org"):
        raise AppException(422, "VALIDATION_ERROR", "visibility must be 'private' or 'org'")

    raw_bytes = await file.read()
    ext, checksum = validate_upload(file.filename or "", raw_bytes)

    existing = db.scalar(
        select(Document).where(
            Document.owner_id == current_user.id,
            Document.checksum == checksum,
            Document.status != "DELETED",
        )
    )
    if existing:
        raise AppException(
            409,
            "DUPLICATE_DOCUMENT",
            f"Document already exists (document_id={existing.id})",
        )

    storage_path = save_uploaded_file(raw_bytes, ext)
    doc = Document(
        owner_id=current_user.id,
        filename=file.filename or f"document.{ext}",
        file_type=ext,
        storage_path=storage_path,
        checksum=checksum,
        visibility=visibility,
        status="UPLOADED",
        stage="UPLOADED",
        progress=0,
    )
    db.add(doc)
    db.flush()

    db.add(
        DocumentPermission(
            document_id=doc.id,
            user_id=current_user.id,
            permission="ADMIN",
        )
    )
    db.commit()
    db.refresh(doc)

    background_tasks.add_task(run_ingestion_pipeline, doc.id)

    return JSONResponse(
        status_code=202,
        content={
            "success": True,
            "message": "Document accepted for processing",
            "trace_id": request.state.trace_id,
            "data": {
                "document_id": str(doc.id),
                "filename": doc.filename,
                "status": doc.status,
                "visibility": doc.visibility,
            },
        },
    )


@router.get("")
def list_documents(
    request: Request,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    status: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    perm_doc_ids = select(DocumentPermission.document_id).where(DocumentPermission.user_id == current_user.id)
    base = (
        select(Document)
        .where(Document.status != "DELETED")
        .where(
            or_(
                Document.owner_id == current_user.id,
                Document.visibility == "org",
                Document.id.in_(perm_doc_ids),
            )
        )
    )
    if status:
        base = base.where(Document.status == status)

    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    docs = db.scalars(base.order_by(Document.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()

    return {
        "success": True,
        "message": "Request completed successfully",
        "trace_id": request.state.trace_id,
        "data": {
            "items": [
                {
                    "document_id": str(d.id),
                    "filename": d.filename,
                    "file_type": d.file_type,
                    "visibility": d.visibility,
                    "status": d.status,
                    "total_chunks": d.total_chunks,
                    "created_at": d.created_at.isoformat() if d.created_at else None,
                }
                for d in docs
            ],
            "pagination": {"page": page, "page_size": page_size, "total": total},
        },
    }


@router.get("/{document_id}")
def get_document(
    document_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    doc = db.get(Document, document_id)
    if not doc:
        raise AppException(404, "DOCUMENT_NOT_FOUND", "The requested document was not found")
    assert_can_read(db, doc, current_user)

    return {
        "success": True,
        "message": "Request completed successfully",
        "trace_id": request.state.trace_id,
        "data": {
            "document_id": str(doc.id),
            "owner_id": str(doc.owner_id),
            "filename": doc.filename,
            "file_type": doc.file_type,
            "visibility": doc.visibility,
            "status": doc.status,
            "total_chunks": doc.total_chunks,
            "error_message": doc.error_message,
            "created_at": doc.created_at.isoformat() if doc.created_at else None,
        },
    }


@router.get("/{document_id}/status")
def get_document_status(
    document_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    doc = db.get(Document, document_id)
    if not doc:
        raise AppException(404, "DOCUMENT_NOT_FOUND", "The requested document was not found")
    assert_can_read(db, doc, current_user)

    return {
        "success": True,
        "message": "Request completed successfully",
        "trace_id": request.state.trace_id,
        "data": {
            "document_id": str(doc.id),
            "status": doc.status,
            "stage": doc.stage,
            "progress": doc.progress,
            "total_chunks": doc.total_chunks,
            "error_message": doc.error_message,
        },
    }


@router.get("/{document_id}/permissions")
def list_permissions(
    document_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    doc = db.get(Document, document_id)
    if not doc:
        raise AppException(404, "DOCUMENT_NOT_FOUND", "The requested document was not found")
    assert_is_admin_of_doc(db, doc, current_user)

    perms = db.scalars(select(DocumentPermission).where(DocumentPermission.document_id == doc.id)).all()
    return {
        "success": True,
        "message": "Request completed successfully",
        "trace_id": request.state.trace_id,
        "data": {
            "items": [
                {"user_id": str(p.user_id), "permission": p.permission}
                for p in perms
            ]
        },
    }


@router.post("/{document_id}/permissions")
def grant_permission(
    document_id: uuid.UUID,
    payload: PermissionGrantRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    doc = db.get(Document, document_id)
    if not doc:
        raise AppException(404, "DOCUMENT_NOT_FOUND", "The requested document was not found")
    assert_is_admin_of_doc(db, doc, current_user)

    target_user = db.get(User, payload.user_id)
    if not target_user:
        raise AppException(404, "USER_NOT_FOUND", "Target user not found")

    perm = db.scalar(
        select(DocumentPermission).where(
            DocumentPermission.document_id == doc.id,
            DocumentPermission.user_id == payload.user_id,
        )
    )
    if perm:
        perm.permission = payload.permission
    else:
        perm = DocumentPermission(document_id=doc.id, user_id=payload.user_id, permission=payload.permission)
        db.add(perm)
    db.commit()

    return {
        "success": True,
        "message": "Permission updated",
        "trace_id": request.state.trace_id,
        "data": {"document_id": str(doc.id), "user_id": str(payload.user_id), "permission": payload.permission},
    }


@router.delete("/{document_id}/permissions/{user_id}")
def revoke_permission(
    document_id: uuid.UUID,
    user_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    doc = db.get(Document, document_id)
    if not doc:
        raise AppException(404, "DOCUMENT_NOT_FOUND", "The requested document was not found")
    assert_is_admin_of_doc(db, doc, current_user)

    if user_id == doc.owner_id:
        raise AppException(400, "CANNOT_REVOKE_OWNER", "Document owner's ADMIN access cannot be revoked")

    perm = db.scalar(
        select(DocumentPermission).where(
            DocumentPermission.document_id == doc.id,
            DocumentPermission.user_id == user_id,
        )
    )
    if not perm:
        raise AppException(404, "PERMISSION_NOT_FOUND", "Permission grant not found")
    db.delete(perm)
    db.commit()

    return {
        "success": True,
        "message": "Permission revoked",
        "trace_id": request.state.trace_id,
        "data": {"document_id": str(doc.id), "user_id": str(user_id)},
    }


@router.delete("/{document_id}")
def delete_document(
    document_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    doc = db.get(Document, document_id)
    if not doc:
        raise AppException(404, "DOCUMENT_NOT_FOUND", "The requested document was not found")
    assert_is_admin_of_doc(db, doc, current_user)

    doc.status = "DELETING"
    doc.stage = "DELETING"
    db.commit()

    purge_document_vectors_and_file(doc)
    db.delete(doc)
    db.commit()

    return {
        "success": True,
        "message": "Document deleted successfully",
        "trace_id": request.state.trace_id,
        "data": {"document_id": str(document_id)},
    }
