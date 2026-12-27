from app.core.config import settings
from app.graph.state import RAGState


def route_after_query_analysis(state: RAGState) -> str:
    if state["retrieval_required"]:
        return "retrieve_documents"
    return "direct_answer"


def route_after_grading(state: RAGState) -> str:
    if state["retrieval_quality"] in ("RELEVANT", "PARTIAL"):
        return "generate_answer"
    if state["retrieval_retry_count"] < settings.max_retrieval_retries:
        return "rewrite_query"
    if state.get("allow_web_search", False):
        return "web_search"
    return "abstain"


def route_after_web_search(state: RAGState) -> str:
    if state["relevant_documents"]:
        return "generate_answer"
    return "abstain"


def route_after_verification(state: RAGState) -> str:
    if (
        state["faithfulness_result"] == "PASSED"
        and state["answer_relevance"] == "RELEVANT"
    ):
        return "final_response"
    if state["regeneration_count"] < settings.max_regeneration_retries:
        return "regenerate_answer"
    if state.get("allow_web_search", False) and not state.get("used_web_search", False):
        return "web_search"
    return "abstain"
