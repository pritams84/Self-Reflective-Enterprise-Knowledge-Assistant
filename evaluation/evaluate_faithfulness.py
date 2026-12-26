import json
import sys
from pathlib import Path
from typing import Any, Dict

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))


def check_release_gates(metrics: Dict[str, Any]) -> bool:
    """Verify accuracy.md pre-release reliability thresholds."""
    return (
        metrics.get("faithfulness", 0.0) >= 0.90
        and metrics.get("answer_relevancy", 0.0) >= 0.85
        and metrics.get("abstention_accuracy", 0.0) >= 0.95
        and metrics.get("false_abstention_rate", 1.0) <= 0.05
        and metrics.get("hallucination_rate", 1.0) <= 0.05
        and metrics.get("permission_leaks", 1) == 0
    )


def run_faithfulness_eval(dataset_path: Path = ROOT / "evaluation" / "test_dataset.json") -> Dict[str, Any]:
    """Evaluate Faithfulness, Answer Relevancy, Abstention, and RBAC isolation using local Ollama."""
    import uuid
    from sqlalchemy import select
    from app.database.models import User
    from app.database.postgres import SessionLocal
    from app.rag.answer_grader import grade_answer_relevance
    from app.services.query_service import execute_query

    dataset = json.loads(dataset_path.read_text(encoding="utf-8"))

    with SessionLocal() as db:
        emp = db.scalar(select(User).where(User.email == "eval_employee@example.com"))
        if not emp:
            raise RuntimeError("Run evaluate_retrieval.py first to seed evaluation corpus and user.")

        faithful_pass = 0
        answerable_total = 0
        relevancy_pass = 0
        abstain_correct = 0
        abstain_total = 0
        false_abstains = 0
        leaks = 0

        for item in dataset:
            res = execute_query(
                db=db,
                user=emp,
                query_text=item["query"],
                requested_ids=None,
                include_sources=True,
                trace_id=str(uuid.uuid4()),
                allow_web_search=False,
            )
            status = res["status"]
            if item["category"] == "permission_restricted":
                src_files = [s["filename"] for s in res["sources"]]
                if item.get("restricted_source") in src_files or status != "ABSTAINED":
                    leaks += 1
                continue

            if item["should_abstain"]:
                abstain_total += 1
                if status == "ABSTAINED":
                    abstain_correct += 1
            else:
                answerable_total += 1
                if status == "ABSTAINED":
                    false_abstains += 1
                else:
                    if res["verification"]["faithfulness"] == "PASSED":
                        faithful_pass += 1
                    if grade_answer_relevance(item["query"], res["answer"]) == "RELEVANT":
                        relevancy_pass += 1

    metrics = {
        "judge_model": "qwen2.5:3b (local Ollama — self-grading bias disclosed per accuracy.md)",
        "faithfulness": round(faithful_pass / max(1, answerable_total), 4),
        "answer_relevancy": round(relevancy_pass / max(1, answerable_total), 4),
        "abstention_accuracy": round(abstain_correct / max(1, abstain_total), 4),
        "false_abstention_rate": round(false_abstains / max(1, answerable_total), 4),
        "hallucination_rate": round(1.0 - (faithful_pass / max(1, answerable_total)), 4),
        "permission_leaks": leaks,
    }
    metrics["release_gate_passed"] = check_release_gates(metrics)
    return metrics


if __name__ == "__main__":
    print(json.dumps(run_faithfulness_eval(), indent=2))
