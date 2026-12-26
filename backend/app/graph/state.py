from typing import Any, Dict, List, Optional, TypedDict


class RAGState(TypedDict):
    """Canonical LangGraph state for Self-RAG + CRAG workflow."""

    trace_id: str
    query: str
    rewritten_query: Optional[str]

    user_id: str
    authorized_document_ids: List[str]

    retrieval_required: bool
    allow_web_search: bool
    used_web_search: bool

    retrieved_documents: List[Dict[str, Any]]
    relevant_documents: List[Dict[str, Any]]
    retrieval_attempts_log: List[Dict[str, Any]]

    retrieval_quality: str          # "RELEVANT" | "PARTIAL" | "IRRELEVANT"
    retrieval_retry_count: int      # bounded by MAX_RETRIEVAL_RETRIES = 2

    generated_answer: str

    faithfulness_result: str        # "PASSED" | "FAILED" | "SKIPPED"
    answer_relevance: str           # "RELEVANT" | "IRRELEVANT" | "SKIPPED"

    regeneration_count: int         # bounded by MAX_REGENERATION_RETRIES = 2

    sources: List[Dict[str, Any]]
    final_answer: str

    status: str                     # "COMPLETED" | "ABSTAINED" | "FAILED"
