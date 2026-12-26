import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "evaluation"))

from benchmark import ABLATION_MODES  # noqa: E402
from evaluate_faithfulness import check_release_gates  # noqa: E402
from evaluate_retrieval import (  # noqa: E402
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
    reciprocal_rank,
)


def test_golden_dataset_schema_and_categories():
    dataset_path = ROOT / "evaluation" / "test_dataset.json"
    data = json.loads(dataset_path.read_text(encoding="utf-8"))
    assert len(data) >= 50

    categories = {item["category"] for item in data}
    assert categories == {
        "direct_factoid",
        "multi_chunk",
        "ambiguous",
        "unanswerable",
        "permission_restricted",
    }

    corpus_dir = ROOT / "evaluation" / "corpus"
    for fname in ("HR_Policy.txt", "IT_Security_SOP.txt", "Engineering_Onboarding.txt", "Executive_Private_Notes.txt"):
        assert (corpus_dir / fname).exists()


def test_retrieval_metric_math():
    retrieved = ["A.txt", "B.txt", "C.txt", "D.txt", "E.txt"]
    expected = ["B.txt", "D.txt"]
    assert precision_at_k(retrieved, expected, k=5) == 0.4
    assert recall_at_k(retrieved, expected, k=5) == 1.0
    assert reciprocal_rank(retrieved, expected) == 0.5
    assert 0.0 < ndcg_at_k(retrieved, expected, k=5) < 1.0


def test_release_gate_blocks_leaks_and_low_faithfulness():
    good = {
        "faithfulness": 0.92,
        "answer_relevancy": 0.88,
        "abstention_accuracy": 0.96,
        "false_abstention_rate": 0.02,
        "hallucination_rate": 0.03,
        "permission_leaks": 0,
    }
    assert check_release_gates(good) is True

    leaked = dict(good, permission_leaks=1)
    assert check_release_gates(leaked) is False

    low_faith = dict(good, faithfulness=0.80)
    assert check_release_gates(low_faith) is False


def test_ablation_modes_present():
    assert len(ABLATION_MODES) == 5
    assert "combined_self_rag_crag" in ABLATION_MODES
