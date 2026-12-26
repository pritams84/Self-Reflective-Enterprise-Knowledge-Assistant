from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

import fitz
from docx import Document as DocxDocument


@dataclass
class ExtractedBlock:
    text: str
    page_number: Optional[int] = None
    section: Optional[str] = None


def extract_text(file_path: str, file_type: str) -> List[ExtractedBlock]:
    """Extract text blocks with page_number and section metadata."""
    ext = file_type.lower()
    if ext == "pdf":
        return _extract_pdf(file_path)
    if ext == "docx":
        return _extract_docx(file_path)
    if ext == "txt":
        return _extract_txt(file_path)
    raise ValueError(f"Unsupported file type: {file_type}")


def _extract_pdf(file_path: str) -> List[ExtractedBlock]:
    blocks: List[ExtractedBlock] = []
    with fitz.open(file_path) as doc:
        for idx, page in enumerate(doc, start=1):
            text = page.get_text("text") or ""
            if text.strip():
                blocks.append(ExtractedBlock(text=text, page_number=idx, section=None))
    return blocks


def _extract_docx(file_path: str) -> List[ExtractedBlock]:
    doc = DocxDocument(file_path)
    blocks: List[ExtractedBlock] = []
    current_section: Optional[str] = None
    buffer: List[str] = []

    for para in doc.paragraphs:
        txt = para.text.strip()
        if not txt:
            continue
        style_name = (para.style.name if para.style else "") or ""
        if style_name.startswith("Heading"):
            if buffer:
                blocks.append(ExtractedBlock(text="\n".join(buffer), page_number=1, section=current_section))
                buffer = []
            current_section = txt[:255]
        else:
            buffer.append(txt)

    if buffer:
        blocks.append(ExtractedBlock(text="\n".join(buffer), page_number=1, section=current_section))
    return blocks


def _extract_txt(file_path: str) -> List[ExtractedBlock]:
    content = Path(file_path).read_text(encoding="utf-8", errors="replace")
    if not content.strip():
        return []
    return [ExtractedBlock(text=content, page_number=1, section=None)]
