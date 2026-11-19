"""Đánh giá RAG: Hit@5, MRR, từ chối đúng; xuất bảng chấm tay trích dẫn.

Chạy:  python -m mekong.rag.evaluate --tune      chỉ dùng câu split=tune, đề xuất min_score, không gọi LLM
       python -m mekong.rag.evaluate --no-llm    đo truy hồi trên câu split=test
       python -m mekong.rag.evaluate             đo đủ, có gọi Claude
Đầu vào: data/knowledge/eval_questions.csv  qid,question,province,gold_doc_ids,in_corpus,split
Đầu ra:  reports/rag_eval.json, reports/rag_manual_grading.csv (2 người chấm cột correct_1, correct_2)
"""
import argparse
import json

import numpy as np
import pandas as pd

from mekong.config import get_path, load_config
from mekong.rag.generate import answer
from mekong.rag.retrieve import Retriever


def retrieval_rows(questions, retriever):
    rows = []
    for q in questions.to_dict("records"):
        found = retriever.search(q["question"], q["province"] or None)
        gold, rank = set(q["gold_doc_ids"].split("|")) - {""}, None
        for i, h in enumerate(found["hits"], 1):
            if h["doc_id"] in gold:
                rank = i
                break
        rows.append(dict(qid=q["qid"], in_corpus=q["in_corpus"] == "1", rank=rank, top_score=found["top_score"]))
    return pd.DataFrame(rows)


def retrieval_metrics(df, min_score):
    inside, outside = df[df["in_corpus"]], df[~df["in_corpus"]]
    return dict(n_in=len(inside), n_out=len(outside), hit5=float(inside["rank"].notna().mean()) if len(inside) else 0.0,
                mrr=float((1 / inside["rank"]).fillna(0).mean()) if len(inside) else 0.0,
                refuse_out=int((outside["top_score"] < min_score).sum()),
                false_refuse_in=float((inside["top_score"] < min_score).mean()) if len(inside) else 0.0)


def tune(df):
    """Ngưỡng tách tốt nhất câu trong và ngoài kho."""
    grid = np.unique(df["top_score"])
    acc = [((df["top_score"] >= t) == df["in_corpus"]).mean() for t in grid]
    return float(grid[int(np.argmax(acc))])


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--tune", action="store_true")
    ap.add_argument("--no-llm", action="store_true")
    args = ap.parse_args(argv)
    cfg = load_config()
    reports = get_path(cfg, "reports")
    q = pd.read_csv(get_path(cfg, "knowledge") / "eval_questions.csv", dtype=str).fillna("")
    retriever = Retriever(cfg)
    if args.tune:
        print("rag.min_score đề xuất:", tune(retrieval_rows(q[q["split"] == "tune"], retriever)))
        return
    test = q[q["split"] == "test"]
    result = retrieval_metrics(retrieval_rows(test, retriever), cfg["rag"]["min_score"])
    if not args.no_llm:
        rows = []
        for r in test.to_dict("records"):
            a = answer(r["question"], r["province"] or None, retriever, cfg)
            rows.append(dict(qid=r["qid"], question=r["question"], in_corpus=r["in_corpus"], status=a["status"], answer=a["answer"],
                             sources=json.dumps(a["sources"], ensure_ascii=False), correct_1="", correct_2=""))
        out = pd.DataFrame(rows)
        out.to_csv(reports / "rag_manual_grading.csv", index=False)
        inside = out[out["in_corpus"] == "1"]
        result["cited_rate"] = float((inside["status"] == "ok").mean())
    (reports / "rag_eval.json").write_text(json.dumps(result, indent=1))
    print(result)


if __name__ == "__main__":
    main()
