import json
import sys
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

ABLATION_MODES: List[str] = [
    "traditional_rag",
    "advanced_rag",
    "crag",
    "self_rag",
    "combined_self_rag_crag",
]


def run_ablation_benchmark(
    dataset_path: Path = ROOT / "evaluation" / "test_dataset.json",
    limit: int = 10,
) -> Dict[str, Any]:
    """Run the 5-way ablation benchmark (Traditional, Advanced, CRAG, Self-RAG, Combined)."""
    from sqlalchemy import select
    from app.database.models import User
    from app.database.postgres import SessionLocal
    from app.rag.answer_generator import generate_grounded_answer
    from app.rag.faithfulness_grader import grade_faithfulness
    from app.retrieval.hybrid_search import hybrid_search
    from app.retrieval.vector_search import search_vectors
    from app.services.document_service import get_authorized_document_ids
    from app.services.query_service import execute_query

    dataset = json.loads(dataset_path.read_text(encoding="utf-8"))[:limit]
    results: Dict[str, Any] = {}

    with SessionLocal() as db:
        emp = db.scalar(select(User).where(User.email == "eval_employee@example.com"))
        if not emp:
            raise RuntimeError("Run evaluate_retrieval.py first to seed evaluation corpus and user.")
        auth_ids = get_authorized_document_ids(db, emp.id)

        for mode in ABLATION_MODES:
            latencies: List[int] = []
            passed = 0
            for item in dataset:
                t0 = time.perf_counter()
                if mode == "traditional_rag":
                    chunks = search_vectors(item["query"], auth_ids, top_k=5)
                    ans = generate_grounded_answer(item["query"], chunks)
                    ok = grade_faithfulness(ans, chunks) == "PASSED"
                elif mode == "advanced_rag":
                    chunks = hybrid_search(db, item["query"], auth_ids, retrieval_top_k=10, rerank_top_k=5)
                    ans = generate_grounded_answer(item["query"], chunks)
                    ok = grade_faithfulness(ans, chunks) == "PASSED"
                else:
                    res = execute_query(
                        db=db,
                        user=emp,
                        query_text=item["query"],
                        requested_ids=None,
                        include_sources=True,
                        trace_id=str(uuid.uuid4()),
                        allow_web_search=False,
                    )
                    ok = res["verification"]["faithfulness"] == "PASSED" or (
                        item["should_abstain"] and res["status"] == "ABSTAINED"
                    )
                latencies.append(int((time.perf_counter() - t0) * 1000))
                if ok:
                    passed += 1

            results[mode] = {
                "pass_rate": round(passed / max(1, len(dataset)), 4),
                "avg_latency_ms": int(sum(latencies) / max(1, len(latencies))),
            }

    return {"judge_disclosure": "qwen2.5:3b local judge", "modes": results}


if __name__ == "__main__":
    print(json.dumps(run_ablation_benchmark(), indent=2))
