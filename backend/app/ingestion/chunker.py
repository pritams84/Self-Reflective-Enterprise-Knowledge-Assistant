from dataclasses import dataclass
from typing import List, Optional

from app.core.config import settings
from app.ingestion.extractor import ExtractedBlock


@dataclass
class TextChunk:
    chunk_index: int
    content: str
    page_number: Optional[int]
    section: Optional[str]
    token_count: int


def chunk_blocks(
    blocks: List[ExtractedBlock],
    chunk_size: int = settings.chunk_size,
    chunk_overlap: int = settings.chunk_overlap,
) -> List[TextChunk]:
    """Split extracted blocks into character-bounded overlapping chunks."""
    chunks: List[TextChunk] = []
    idx = 0

    for block in blocks:
        text = block.text.strip()
        if not text:
            continue

        start = 0
        length = len(text)
        while start < length:
            end = min(start + chunk_size, length)
            if end < length:
                split_at = text.rfind(" ", start + chunk_size // 2, end)
                if split_at != -1:
                    end = split_at

            piece = text[start:end].strip()
            if piece:
                est_tokens = max(1, len(piece.split()))
                chunks.append(
                    TextChunk(
                        chunk_index=idx,
                        content=piece,
                        page_number=block.page_number,
                        section=block.section,
                        token_count=est_tokens,
                    )
                )
                idx += 1

            if end >= length:
                break
            start = max(end - chunk_overlap, start + 1)

    return chunks
