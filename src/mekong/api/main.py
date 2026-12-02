"""API chỉ đọc cho website. Đường dẫn trùng website_ui/src/lib/api/http.ts.

Chạy:  PYTHONPATH=src uvicorn mekong.api.main:app --reload --port 8000
Production chạy 1 worker để bộ đếm /chat dùng chung.
"""
import json
import os
import time
from collections import defaultdict, deque

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from mekong.api import schemas as S
from mekong.config import get_path, load_config
from mekong.rag.generate import NO_DOC, TEMP_ERROR, answer, month_spend
from mekong.services.report import ReportCache
from mekong.storage.store import NotFound, Store

cfg = load_config()
store = Store(cfg)
report_cache = ReportCache(cfg)
app = FastAPI(title="Mekong Drought API")
origins = os.getenv("ALLOWED_ORIGINS", ",".join(cfg["web_api"]["allowed_origins"])).split(",")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])
app.add_middleware(GZipMiddleware, minimum_size=2048)
_hits, _retriever, _facts = defaultdict(deque), None, None


@app.exception_handler(NotFound)
def not_found(_, exc):
    return JSONResponse(status_code=404, content={"detail": str(exc)})


@app.get("/health")
def health():
    try:
        return {"status": "ok", "latest": store.latest()}
    except NotFound:
        return {"status": "no_data", "latest": None}


@app.get("/meta", response_model=S.Meta)
def meta():
    return store.meta()


@app.get("/meta.js")
def meta_js():
    return Response(f"window.__MEKONG_META__={json.dumps(store.meta())};", media_type="text/javascript")


@app.get("/forecast", response_model=S.Forecast)
def forecast(station: str, month: str | None = None):
    return store.forecast(station, month)


@app.get("/history", response_model=S.History)
def history(station: str, start: str | None = Query(None, alias="from"), to: str | None = None):
    return store.history(station, start, to)


@app.get("/salinity-risk", response_model=S.SalinityRisk)
def salinity(month: str | None = None):
    return store.salinity(month)


@app.get("/explain", response_model=S.Explanation)
def explain(station: str, h: int = Query(1, ge=1, le=3), month: str | None = None):
    return store.explain(station, h, month)


@app.get("/metrics", response_model=S.Metrics)
def metrics():
    return store.metrics()


@app.get("/report", response_model=S.Report)
def report():
    return report_cache.get()


@app.get("/recommendations", response_model=S.Recommendations)
def recommendations(station: str, month: str | None = None, crop: str | None = None):
    return store.recommendations(station, month, crop)


def _rate_limit(ip):
    now, q = time.time(), _hits[ip]
    while q and now - q[0] > 3600:
        q.popleft()
    if len(q) >= cfg["web_api"]["chat_per_hour"]:
        raise HTTPException(429, "Bạn đã hỏi quá nhiều, vui lòng thử lại sau.")
    q.append(now)


def _get_retriever():
    global _retriever
    if _retriever is None:
        from mekong.rag.retrieve import Retriever
        _retriever = Retriever(cfg)
    return _retriever


def _get_facts():
    global _facts
    if _facts is None:
        from mekong.rag.extract import load_facts
        from mekong.services.recommend import fact_index
        _facts = fact_index(load_facts(cfg))
    return _facts


@app.post("/chat", response_model=S.ChatReply)
def chat(body: S.ChatRequest, request: Request):      # def thường: chạy trong threadpool vì truy hồi chặn CPU
    _rate_limit(request.client.host)
    store.check_station(body.station)
    if not (get_path(cfg, "knowledge") / "index" / "chunks.jsonl").exists():
        return {"status": "no_index", "answer": NO_DOC, "sources": []}
    if cfg["rag"].get("mode", "extractive") != "llm":
        from mekong.rag import extractive
        return extractive.answer(body.message[:1000], body.station, _get_retriever(), _get_facts(), cfg)
    if month_spend(cfg) >= cfg["rag"]["monthly_budget_usd"]:
        return {"status": "budget", "answer": TEMP_ERROR, "sources": []}
    return answer(body.message[:1000], body.station, _get_retriever(), cfg)
