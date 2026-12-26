from qdrant_client import QdrantClient
from qdrant_client.models import Distance, PayloadSchemaType, VectorParams

from app.core.config import settings

EMBEDDING_DIM = 768


def get_qdrant_client() -> QdrantClient:
    """Return a configured Qdrant client."""
    return QdrantClient(url=settings.qdrant_url)


def ensure_qdrant_collection() -> None:
    """Create the canonical Qdrant collection and payload indexes if missing."""
    client = get_qdrant_client()
    collections = [c.name for c in client.get_collections().collections]
    if settings.qdrant_collection not in collections:
        client.create_collection(
            collection_name=settings.qdrant_collection,
            vectors_config=VectorParams(size=EMBEDDING_DIM, distance=Distance.COSINE),
        )
        client.create_payload_index(
            collection_name=settings.qdrant_collection,
            field_name="document_id",
            field_schema=PayloadSchemaType.KEYWORD,
        )
        client.create_payload_index(
            collection_name=settings.qdrant_collection,
            field_name="owner_id",
            field_schema=PayloadSchemaType.KEYWORD,
        )
