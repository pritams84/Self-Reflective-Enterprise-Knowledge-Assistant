import uuid

from qdrant_client.models import PointStruct
from sqlalchemy import func

from app.core.config import settings
from app.database.models import Document, DocumentChunk
from app.database.postgres import SessionLocal
from app.database.qdrant import ensure_qdrant_collection, get_qdrant_client
from app.ingestion.chunker import chunk_blocks
from app.ingestion.cleaner import clean_text
from app.ingestion.embedder import embed_texts
from app.ingestion.extractor import ExtractedBlock, extract_text


def run_ingestion_pipeline(document_id: uuid.UUID) -> None:
    """Extract, clean, chunk, embed, and index a document into PostgreSQL and Qdrant."""
    with SessionLocal() as db:
        doc = db.get(Document, document_id)
        if not doc or doc.status in ("DELETING", "DELETED"):
            return

        try:
            doc.status = "PROCESSING"
            doc.stage = "EXTRACTING"
            doc.progress = 10
            db.commit()

            raw_blocks = extract_text(doc.storage_path, doc.file_type)
            cleaned_blocks = [
                ExtractedBlock(
                    text=clean_text(b.text),
                    page_number=b.page_number,
                    section=b.section,
                )
                for b in raw_blocks
                if clean_text(b.text)
            ]

            doc.stage = "CHUNKING"
            doc.progress = 35
            db.commit()

            chunks = chunk_blocks(cleaned_blocks)
            if not chunks:
                raise ValueError("No extractable text found in document")

            doc.stage = "EMBEDDING"
            doc.progress = 60
            db.commit()

            vectors = embed_texts([c.content for c in chunks])

            doc.stage = "INDEXING"
            doc.progress = 85
            db.commit()

            ensure_qdrant_collection()
            qdrant = get_qdrant_client()
            points = []

            for chunk, vector in zip(chunks, vectors):
                chunk_uuid = uuid.uuid4()
                vector_uuid = uuid.uuid4()

                db.add(
                    DocumentChunk(
                        id=chunk_uuid,
                        document_id=doc.id,
                        chunk_index=chunk.chunk_index,
                        content=chunk.content,
                        page_number=chunk.page_number,
                        section=chunk.section,
                        vector_id=vector_uuid,
                        token_count=chunk.token_count,
                        search_vector=func.to_tsvector("english", chunk.content),
                    )
                )

                points.append(
                    PointStruct(
                        id=str(vector_uuid),
                        vector=vector,
                        payload={
                            "document_id": str(doc.id),
                            "chunk_id": str(chunk_uuid),
                            "owner_id": str(doc.owner_id),
                            "filename": doc.filename,
                            "page_number": chunk.page_number,
                            "section": chunk.section,
                            "content": chunk.content,
                        },
                    )
                )

            qdrant.upsert(collection_name=settings.qdrant_collection, points=points)

            doc.status = "COMPLETED"
            doc.stage = "COMPLETED"
            doc.progress = 100
            doc.total_chunks = len(chunks)
            doc.error_message = None
            db.commit()

        except Exception as exc:
            db.rollback()
            doc = db.get(Document, document_id)
            if doc:
                doc.status = "FAILED"
                doc.stage = "FAILED"
                doc.error_message = str(exc)[:1000]
                db.commit()
