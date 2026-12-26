from langgraph.graph import END, START, StateGraph
from sqlalchemy.orm import Session

from app.graph.edges import (
    route_after_grading,
    route_after_query_analysis,
    route_after_verification,
    route_after_web_search,
)
from app.graph.nodes import make_nodes
from app.graph.state import RAGState


def build_rag_graph(db: Session, include_sources: bool = True):
    """Compile the Self-RAG + CRAG LangGraph workflow."""
    nodes = make_nodes(db, include_sources=include_sources)
    graph = StateGraph(RAGState)

    for name, fn in nodes.items():
        graph.add_node(name, fn)

    graph.add_edge(START, "query_analyzer")
    graph.add_conditional_edges("query_analyzer", route_after_query_analysis)
    graph.add_edge("direct_answer", "final_response")

    graph.add_edge("retrieve_documents", "grade_documents")
    graph.add_conditional_edges("grade_documents", route_after_grading)
    graph.add_edge("rewrite_query", "retrieve_documents")
    graph.add_conditional_edges("web_search", route_after_web_search)

    graph.add_edge("generate_answer", "grade_faithfulness")
    graph.add_edge("grade_faithfulness", "grade_answer")
    graph.add_conditional_edges("grade_answer", route_after_verification)
    graph.add_edge("regenerate_answer", "grade_faithfulness")

    graph.add_edge("final_response", END)
    graph.add_edge("abstain", END)

    return graph.compile()
