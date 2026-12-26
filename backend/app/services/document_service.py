import hashlib
import io
import uuid
import zipfile
from pathlib import Path
from typing import List, Tuple

from qdrant_client.models import FieldCondition, Filter, FilterSelector, MatchValue
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppException
from app.database.models import Document, DocumentPermission, User
from app.database.postgres import SessionLocal
from app.database.qdrant import get_qdrant_client

MAX_DOCX_UNCOMPRESSED_BYTES = 100 * 1024 * 1024  # 100 MB zip-bomb guard


def validate_upload(filename: str, raw_bytes: bytes) -> Tuple[str, str]:
    """Validate extension, size, magic bytes, and return (ext, sha256_checksum)."""
    if not filename or "." not in filename:
        raise AppException(415, "UNSUPPORTED_FILE_FORMAT", "File must have a valid extension")

    ext = filename.rsplit(".", 1)[-1].lower()
    allowed = {e.strip().lower() for e in settings.allowed_extensions.split(",") if e.strip()}
    if ext not in allowed:
        raise AppException(415, "UNSUPPORTED_FILE_FORMAT", f"Unsupported file format: .{ext}")

    max_bytes = settings.max_file_size_mb * 1024 * 1024
    if len(raw_bytes) == 0:
        raise AppException(400, "EMPTY_FILE", "Uploaded file is empty")
    if len(raw_bytes) > max_bytes:
        raise AppException(413, "FILE_TOO_LARGE", f"File exceeds {settings.max_file_size_mb} MB limit")

    if ext == "pdf":
        if not raw_bytes.startswith(b"%PDF-"):
            raise AppException(415, "INVALID_FILE_CONTENT", "Invalid PDF header")
    elif ext == "docx":
        if not raw_bytes.startswith(b"PK\x03\x04"):
            raise AppException(415, "INVALID_FILE_CONTENT", "Invalid DOCX archive header")
        try:
            with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
                total_uncompressed = sum(info.file_size for info in zf.infolist())
                if total_uncompressed > MAX_DOCX_UNCOMPRESSED_BYTES:
                    raise AppException(413, "FILE_TOO_LARGE", "DOCX uncompressed content exceeds safety limit")
                if "word/document.xml" not in zf.namelist():
                    raise AppException(415, "INVALID_FILE_CONTENT", "Missing word/document.xml in DOCX")
        except zipfile.BadZipFile:
            raise AppException(415, "INVALID_FILE_CONTENT", "Corrupt DOCX archive")
    elif ext == "txt":
        if b"\x00" in raw_bytes[:4096]:
            raise AppException(415, "INVALID_FILE_CONTENT", "Binary content is not allowed in TXT files")

    checksum = hashlib.sha256(raw_bytes).hexdigest()
    return ext, checksum


def save_uploaded_file(raw_bytes: bytes, ext: str) -> str:
    """Save file using a UUID filename inside UPLOAD_DIR."""
    upload_root = Path(settings.upload_dir)
    upload_root.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid.uuid4()}.{ext}"
    dest = upload_root / safe_name
    dest.write_bytes(raw_bytes)
    return str(dest)


def get_authorized_document_ids(db: Session, user_id: uuid.UUID, statuses: Tuple[str, ...] = ("COMPLETED",)) -> List[uuid.UUID]:
    """Return document IDs the user owns, has explicit permission for, or are org-visible."""
    perm_doc_ids = select(DocumentPermission.document_id).where(DocumentPermission.user_id == user_id)
    stmt = (
        select(Document.id)
        .where(Document.status.in_(statuses))
        .where(
            or_(
                Document.owner_id == user_id,
                Document.visibility == "org",
                Document.id.in_(perm_doc_ids),
            )
        )
    )
    return list(db.scalars(stmt).all())


def assert_can_read(db: Session, doc: Document, user: User) -> None:
    if doc.status == "DELETED":
        raise AppException(404, "DOCUMENT_NOT_FOUND", "The requested document was not found")
    if doc.owner_id == user.id or doc.visibility == "org":
        return
    perm = db.scalar(
        select(DocumentPermission).where(
            DocumentPermission.document_id == doc.id,
            DocumentPermission.user_id == user.id,
        )
    )
    if not perm:
        raise AppException(403, "PERMISSION_DENIED", "You do not have permission to access this document")


def assert_is_admin_of_doc(db: Session, doc: Document, user: User) -> None:
    if doc.status == "DELETED":
        raise AppException(404, "DOCUMENT_NOT_FOUND", "The requested document was not found")
    if doc.owner_id == user.id:
        return
    perm = db.scalar(
        select(DocumentPermission).where(
            DocumentPermission.document_id == doc.id,
            DocumentPermission.user_id == user.id,
            DocumentPermission.permission == "ADMIN",
        )
    )
    if not perm:
        raise AppException(403, "PERMISSION_DENIED", "Admin permission on this document is required")


def purge_document_vectors_and_file(doc: Document) -> None:
    """Remove Qdrant vectors and local file for a deleted document."""
    try:
        qdrant = get_qdrant_client()
        qdrant.delete(
            collection_name=settings.qdrant_collection,
            points_selector=FilterSelector(
                filter=Filter(
                    must=[FieldCondition(key="document_id", match=MatchValue(value=str(doc.id)))]
                )
            ),
        )
    except Exception:
        pass

    try:
        p = Path(doc.storage_path)
        if p.exists():
            p.unlink()
    except Exception:
        pass


def reconcile_stuck_documents() -> None:
    """Recover documents left in PROCESSING or DELETING after a crash/restart."""
    with SessionLocal() as db:
        stuck_processing = db.scalars(select(Document).where(Document.status == "PROCESSING")).all()
        for doc in stuck_processing:
            doc.status = "FAILED"
            doc.stage = "FAILED"
            doc.error_message = "Interrupted by server restart"

        stuck_deleting = db.scalars(select(Document).where(Document.status == "DELETING")).all()
        for doc in stuck_deleting:
            purge_document_vectors_and_file(doc)
            doc.status = "DELETED"
            doc.stage = "DELETED"
        db.commit()
