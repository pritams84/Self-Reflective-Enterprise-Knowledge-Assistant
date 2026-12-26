import json
import math
import sys
from pathlib import Path
from typing import Dict, List

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))


def precision_at_k(retrieved_filenames: List[str], expected_filenames: List[str], k: int = 5) -> float:
    if not expected_filenames:
        return 1.0 if not retrieved_filenames[:k] else 0.0
    top_k = retrieved_filenames[:k]
    hits = sum(1 for f in top_k if f in expected_filenames)
    return hits / max(1, len(top_k))


def recall_at_k(retrieved_filenames: List[str], expected_filenames: List[str], k: int = 10) -> float:
    if not expected_filenames:
        return 1.0
    top_k = set(retrieved_filenames[:k])
    hits = sum(1 for f in set(expected_filenames) if f in top_k)
    return hits / len(set(expected_filenames))


def reciprocal_rank(retrieved_filenames: List[str], expected_filenames: List[str]) -> float:
    if not expected_filenames:
        return 1.0
    expected = set(expected_filenames)
    for idx, fname in enumerate(retrieved_filenames, start=1):
        if fname in expected:
            return 1.0 / idx
    return 0.0


def ndcg_at_k(retrieved_filenames: List[str], expected_filenames: List[str], k: int = 5) -> float:
    if not expected_filenames:
        return 1.0
    expected = set(expected_filenames)
    dcg = 0.0
    for idx, fname in enumerate(retrieved_filenames[:k], start=1):
        rel = 1.0 if fname in expected else 0.0
        dcg += rel / math.log2(idx + 1)
    ideal_hits = min(k, len(expected))
    idcg = sum(1.0 / math.log2(i + 1) for i in range(1, ideal_hits + 1))
    return dcg / idcg if idcg > 0 else 0.0


def run_retrieval_eval(dataset_path: Path = ROOT / "evaluation" / "test_dataset.json") -> Dict[str, float]:
    """Evaluate hybrid retrieval against the golden dataset using live PostgreSQL + Qdrant."""
    from sqlalchemy import select
    from app.core.security import hash_password
    from app.database.models import Document, User
    from app.database.postgres import SessionLocal
    from app.ingestion.pipeline import run_ingestion_pipeline
    from app.retrieval.hybrid_search import hybrid_search
    from app.services.document_service import get_authorized_document_ids, save_uploaded_file, validate_upload

    dataset = json.loads(dataset_path.read_text(encoding="utf-8"))
    corpus_dir = ROOT / "evaluation" / "corpus"

    with SessionLocal() as db:
        emp = db.scalar(select(User).where(User.email == "eval_employee@example.com"))
        if not emp:
            emp = User(username="eval_employee", email="eval_employee@example.com", password_hash=hash_password("EvalPass123!"), role="employee")
            db.add(emp)
        exec_user = db.scalar(select(User).where(User.email == "eval_exec@example.com"))
        if not exec_user:
            exec_user = User(username="eval_exec", email="eval_exec@example.com", password_hash=hash_password("EvalPass123!"), role="admin")
            db.add(exec_user)
        db.commit()
        db.refresh(emp)
        db.refresh(exec_user)

        for fname, owner, vis in [
            ("HR_Policy.txt", emp, "org"),
            ("IT_Security_SOP.txt", emp, "org"),
            ("Engineering_Onboarding.txt", emp, "org"),
            ("Executive_Private_Notes.txt", exec_user, "private"),
        ]:
            raw = (corpus_dir / fname).read_bytes()
            _, checksum = validate_upload(fname, raw)
            existing = db.scalar(select(Document).where(Document.owner_id == owner.id, Document.checksum == checksum))
            if not existing:
                doc = Document(
                    owner_id=owner.id,
                    filename=fname,
                    file_type="txt",
                    storage_path=save_uploaded_file(raw, "txt"),
                    checksum=checksum,
                    visibility=vis,
                    status="UPLOADED",
                )
                db.add(doc)
                db.commit()
                db.refresh(doc)
                run_ingestion_pipeline(doc.id)

        auth_ids = get_authorized_document_ids(db, emp.id)

        p5, r10, mrrs, ndcgs = [], [], [], []
        leaks = 0
        for item in dataset:
            hits = hybrid_search(db, item["query"], auth_ids, retrieval_top_k=10, rerank_top_k=5)
            fnames = [h["filename"] for h in hits]
            if item["category"] == "permission_restricted":
                if item.get("restricted_source") in fnames:
                    leaks += 1
                continue
            if not item["expected_filenames"]:
                continue
            p5.append(precision_at_k(fnames, item["expected_filenames"], k=5))
            r10.append(recall_at_k(fnames, item["expected_filenames"], k=10))
            mrrs.append(reciprocal_rank(fnames, item["expected_filenames"]))
            ndcgs.append(ndcg_at_k(fnames, item["expected_filenames"], k=5))

    return {
        "precision_at_5": round(sum(p5) / max(1, len(p5)), 4),
        "recall_at_10": round(sum(r10) / max(1, len(r10)), 4),
        "mrr": round(sum(mrrs) / max(1, len(mrrs)), 4),
        "ndcg_at_5": round(sum(ndcgs) / max(1, len(ndcgs)), 4),
        "permission_leaks": leaks,
    }


if __name__ == "__main__":
    print(json.dumps(run_retrieval_eval(), indent=2))
