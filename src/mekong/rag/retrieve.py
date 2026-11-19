"""Truy hồi dựa trên nội dung: TF-IDF + cosine -> top-5, có lọc tỉnh và hiệu lực."""
import json

import numpy as np
from joblib import load
from scipy.sparse import load_npz

from mekong.config import get_path

SYNONYMS = {"gió chướng": "gió đông bắc", "nước lợ": "nước mặn", "‰": "g/l", "hạn mặn": "xâm nhập mặn"}


def expand(query):
    extra = [v for k, v in SYNONYMS.items() if k in query.lower()] + [k for k, v in SYNONYMS.items() if v in query.lower()]
    return " ".join([query, *extra])


class Retriever:
    def __init__(self, cfg):
        self.opt = cfg["rag"]
        index = get_path(cfg, "knowledge") / "index"
        self.chunks = [json.loads(x) for x in (index / "chunks.jsonl").read_text(encoding="utf-8").splitlines()]
        self.X = load_npz(index / "tfidf.npz")
        self.vectorizer = load(index / "tfidf.joblib")

    def _allowed(self, station):
        active = np.array([c["status"] != "superseded" for c in self.chunks])
        if not active.any():
            active[:] = True
        if not station:
            return active, False
        local = np.array([bool({station, "DBSCL"} & set(c["provinces"].split("|"))) for c in self.chunks]) & active
        return (active, True) if local.sum() < self.opt["min_province_chunks"] else (local, False)

    def search(self, query, station=None):
        allowed, relaxed = self._allowed(station)
        cosine = (self.X @ self.vectorizer.transform([expand(query)]).T).toarray().ravel()
        ids = [int(i) for i in np.argsort(-np.where(allowed, cosine, -np.inf))[:min(self.opt["top_k"], int(allowed.sum()))]]
        ids.sort(key=lambda i: self.chunks[i]["effective_date"], reverse=True)   # cùng điểm: văn bản mới trước
        ids.sort(key=lambda i: -cosine[i])
        hits = [dict(self.chunks[i], cosine=float(cosine[i])) for i in ids]
        return dict(hits=hits, top_score=float(cosine[ids[0]]) if ids else 0.0, relaxed_province=relaxed)
