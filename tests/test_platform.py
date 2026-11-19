"""Test cho dự báo, SRI, luật, publish, RAG và hợp đồng API. Không cần mạng, không tốn tiền."""
import hashlib
import json
import re
from pathlib import Path
from types import SimpleNamespace as NS

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel

from mekong.config import ROOT, load_config
from mekong.features.build import assign_split
from mekong.forecasting import frozen
from mekong.forecasting.common import classes, climatology, load_ml
from mekong.forecasting.models import Platt, apply_policy, decide
from mekong.rag import generate as gen
from mekong.rag.ingest import build_index, chunk, clean_pages
from mekong.rag.retrieve import Retriever
from mekong.services import publish as pub
from mekong.services.recommend import apply_rules, fires, load_agri, load_rules

CFG = load_config()
RULES = load_rules()
AGRI = load_agri(CFG)


# ---------------------------------------------------------------- dự báo
def test_split_marks_forward_after_test_end():
    dates = pd.Series(pd.to_datetime(["2025-09-01", "2025-10-01"]))
    assert assign_split(dates, CFG).tolist() == ["test", "forward"]


def test_load_ml_blocks_test():
    try:
        df = load_ml(CFG)
    except FileNotFoundError:
        pytest.skip("CI không có dữ liệu")
    assert set(df["split"]) <= {"train", "val"}


def test_classes_boundaries():
    assert classes([-1.0, -0.99, 0.99, 1.0]).tolist() == [0, 1, 1, 2]


def test_decide_bias_can_raise_drought():
    p = np.array([[0.3, 0.6, 0.1]])
    assert decide(p, (0, 0)).tolist() == [1] and decide(p, (1.0, 0)).tolist() == [0]


def test_decide_seasonal_bias_follows_issue_month():
    p = np.array([[0.3, 0.6, 0.1], [0.3, 0.6, 0.1]])
    bias = {"dry": (1.0, 0.0), "wet": (0.0, 0.0)}      # tháng 1 thuộc mùa phát hành khô, tháng 7 thì không
    assert decide(p, bias, np.array([1, 7])).tolist() == [0, 1]
    with pytest.raises(ValueError):
        decide(p, bias)


def test_policy_only_h3_wet_issue_months():
    p, clim = np.array([[0.4, 0.3, 0.3]]), np.array([[0.2, 0.6, 0.2]])
    assert apply_policy(p, clim, np.array([7]), 3).tolist() == clim.tolist()
    assert apply_policy(p, clim, np.array([1]), 3).tolist() == p.tolist()
    assert apply_policy(p, clim, np.array([7]), 2).tolist() == p.tolist()


def test_platt_output_is_probability():
    rng = np.random.default_rng(0)
    p, y = rng.dirichlet([1, 1, 1], 300), rng.integers(0, 3, 300)
    assert np.allclose(Platt().fit(p, y).predict_proba(p).sum(1), 1)


def test_climatology_uses_target_month():
    df = pd.DataFrame(dict(date=pd.to_datetime(["2000-01-01", "2000-02-01"]), target_spei3_h1=[-2.0, 2.0]))
    t = climatology(df, 1)
    assert t[2].tolist() == [1, 0, 0] and t[3].tolist() == [0, 0, 1]


def test_frozen_detects_change(tmp_path):
    (tmp_path / "a.bin").write_bytes(b"1")
    frozen.write(tmp_path)
    assert frozen.check(tmp_path) == []
    (tmp_path / "a.bin").write_bytes(b"2")
    assert frozen.check(tmp_path) == ["a.bin"]


# ---------------------------------------------------------------- luật: mỗi luật tự sinh test kích hoạt và không kích hoạt
def _ids(ctx, crops):
    return [a["rule_id"] for a in apply_rules(RULES, ctx, crops, AGRI)]


@pytest.mark.parametrize("rule", RULES, ids=lambda r: r["id"])
def test_rule_fires(rule):
    assert rule["id"] in _ids(rule["tests"]["fire"], rule["tests"]["crops"])


@pytest.mark.parametrize("rule", RULES, ids=lambda r: r["id"])
def test_rule_skips(rule):
    t = rule["tests"]
    assert rule["id"] not in _ids(t.get("skip", {}), t.get("skip_crops", t["crops"]))


def test_h3_cannot_raise_priority_one():
    assert _ids(dict(p_drought_h3=0.99), ["rice"]) == ["no_risk"]


# ---------------------------------------------------------------- publish
def _publishable(d, stations):
    d.mkdir()
    rows = [dict(station=s, h=h, p_drought=0.2, p_normal=0.5, p_wet=0.3) for s in stations for h in (1, 2, 3)]
    pd.DataFrame(rows).to_csv(d / "forecast.csv", index=False)
    pd.DataFrame([dict(station=s, h=h, sri=0.1) for s in stations for h in (1, 2, 3)]).to_csv(d / "salinity_risk.csv", index=False)
    (d / "recommendations.json").write_text(json.dumps({s: {} for s in stations}))


def test_publish_moves_latest(tmp_path):
    _publishable(tmp_path / "t", ["A", "B"])
    pub.publish(tmp_path / "t", "2026-01", tmp_path, ["A", "B"])
    assert pub.latest(tmp_path) == "2026-01" and (tmp_path / "2026-01" / "forecast.csv").exists()


def test_publish_rejects_bad_keeps_latest(tmp_path):
    (tmp_path / "LATEST").write_text("2025-12")
    _publishable(tmp_path / "t", ["A"])
    with pytest.raises(SystemExit):
        pub.publish(tmp_path / "t", "2026-01", tmp_path, ["A", "B"])
    assert pub.latest(tmp_path) == "2025-12"


# ---------------------------------------------------------------- RAG và Claude giả
PAD = "Áp dụng cho các hộ sản xuất trong vùng ảnh hưởng."


def rag_cfg(tmp_path, min_score=0.1):
    (tmp_path / "raw").mkdir()
    (tmp_path / "raw" / "a.txt").write_text(
        f"Điều 1. Sầu riêng bị hại khi độ mặn vượt 0,5 g/l. {PAD}\fĐiều 2. Cần trữ nước ngọt. {PAD}", encoding="utf-8")
    (tmp_path / "raw" / "b.txt").write_text(
        f"Điều 1. Lúa Đông Xuân nên xuống giống sớm để né mặn. {PAD}\fĐiều 2. Theo dõi cống. {PAD}", encoding="utf-8")
    rows = [("A", "Sầu riêng", "BT", "a"), ("B", "Lúa", "DBSCL", "b")]
    for i in range(6):                     # TF-IDF cần đủ số tài liệu để IDF có nghĩa
        (tmp_path / "raw" / f"f{i}.txt").write_text(f"Điều 1. Hướng dẫn chung số {i} về thủy lợi. {PAD}", encoding="utf-8")
        rows.append((f"F{i}", f"Phụ {i}", "DBSCL", f"f{i}"))
    for _, _, _, name in rows:
        (tmp_path / "raw" / f"{name}.pdf").write_bytes(b"")
    pd.DataFrame([dict(doc_id=d, title=t, issuer="", year="", doc_type="", provinces=p, topics="", language="vi", file=f"{n}.pdf",
        url=d,
                       effective_date="2025", status="active") for d, t, p, n in rows]).to_csv(tmp_path / "manifest.csv", index=False)
    cfg = dict(CFG)
    cfg["paths"] = {**CFG["paths"], "knowledge": str(tmp_path), "logs": str(tmp_path / "logs")}
    cfg["rag"] = {**CFG["rag"], "min_score": min_score, "min_province_chunks": 1}
    return cfg


def test_clean_pages_removes_repeated_header():
    pages = clean_pages(["Bộ NN\nNội dung một\n1", "Bộ NN\nNội dung hai\n2", "Bộ NN\nNội dung ba\n3"])
    assert all("Bộ NN" not in p for p in pages) and "Nội dung hai" in pages[1]


def test_chunk_long_block_is_windowed():
    c = chunk([" ".join(["từ"] * 1200)], size=350, max_size=500, overlap=60)
    assert len(c) > 3 and all(len(x["text"].split()) <= 350 for x in c)


def test_retrieve_finds_right_document(tmp_path):
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    r = Retriever(cfg).search("độ mặn sầu riêng", "BT")
    assert r["hits"][0]["doc_id"] == "A"


class FakeClaude:
    def __init__(self, stop="end_turn", cite=True):
        cites = [NS(document_index=0, cited_text="Sầu riêng bị hại")] if cite else None
        msg = NS(stop_reason=stop, usage=NS(input_tokens=100, output_tokens=10), content=[NS(type="text", text="Trả lời",
            citations=cites)])
        self.beta = NS(messages=NS(create=lambda **kw: msg))


def test_answer_has_citation(tmp_path):
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    a = gen.answer("độ mặn sầu riêng", "BT", Retriever(cfg), cfg, FakeClaude())
    assert a["status"] == "ok" and a["sources"][0]["title"].startswith("Sầu riêng")


def test_low_score_refuses_without_calling_llm(tmp_path):
    cfg = rag_cfg(tmp_path, min_score=2.0)
    build_index(cfg)
    a = gen.answer("giá vàng hôm nay", None, Retriever(cfg), cfg, client="không được gọi")
    assert a["status"] == "no_document" and a["answer"] == gen.NO_DOC


def test_answer_without_citation_is_rejected(tmp_path):
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    a = gen.answer("độ mặn sầu riêng", "BT", Retriever(cfg), cfg, FakeClaude(cite=False))
    assert a["status"] == "no_citation" and a["sources"] == []


# ---------------------------------------------------------------- hợp đồng API
def ts_interfaces():
    text = (ROOT / "website_ui/src/lib/api/types.ts").read_text(encoding="utf-8")
    out = {}
    for name, body in re.findall(r"export interface (\w+) \{(.*?)\n\}", text, re.S):
        out[name] = set(re.findall(r"^\s+(\w+)\??:", body, re.M))
    return out


@pytest.mark.parametrize("name", ["ClassProbs", "ForecastHorizon", "Forecast", "History", "SriParts", "SalinityHorizon",
    "SriThresholds",
                                  "SalinityRisk", "ShapValue", "Explanation", "HorizonMetrics", "Metrics", "Source", "Action",
                                  "Recommendations", "ChatReply"])
def test_schema_matches_types_ts(name):
    from mekong.api import schemas
    model: type[BaseModel] = getattr(schemas, name)
    assert (ts_interfaces()[name] - {"mock"}) == set(model.model_fields)


@pytest.fixture()
def client(tmp_path, monkeypatch):
    from mekong.api import main
    root = tmp_path / "serving"
    (root / "2026-01").mkdir(parents=True); (root / "shared").mkdir()
    pd.DataFrame([dict(issued="2026-01", station="BT", h=h, target=f"2026-0{h + 1}", q10=-1.0, q50=0.0, q90=1.0, p_drought=0.2,
        p_normal=0.5,
                       p_wet=0.3, cls=1) for h in (1, 2, 3)]).to_csv(root / "2026-01/forecast.csv", index=False)
    pd.DataFrame([dict(station="BT", h=h, target=f"2026-0{h + 1}", sri=0.5, flow=0.1, drought=0.2, wind=0.1, tide=0.1, factor=1.0,
        dry=True,
                       level="medium") for h in (1, 2, 3)]).to_csv(root / "2026-01/salinity_risk.csv", index=False)
    pd.DataFrame([dict(station="BT", h=1, feature="spei3", label="SPEI", raw=0.1, shap=0.2, base=0.0,
        prediction=0.2)]).to_csv(root / "2026-01/explain.csv", index=False)
    (root / "2026-01/recommendations.json").write_text(json.dumps({"BT": dict(crops=["coconut"], actions=[dict(
        id=1, priority=2, crop="coconut", cropName="Dừa", title="t", why="w", explanation=None, sources=[], rule_id="x",
            query="q")])}))
    pd.DataFrame(dict(date=["2026-01", "2026-02"], station="BT", spei3=[0.1, None], q_TC_anom=[0.0, 0.1], q_KR_anom=[0.0,
        0.1])).to_csv(root / "shared/history.csv", index=False)
    (root / "shared/metrics.json").write_text(json.dumps(dict(split="s", classes=["a", "b", "c"], target=0.6, horizons=[],
        baselines=[])))
    (root / "LATEST").write_text("2026-01")
    monkeypatch.setattr(main.store, "root", root)
    return TestClient(main.app)


@pytest.mark.parametrize("path", ["/health", "/meta", "/meta.js", "/forecast?station=BT", "/history?station=BT&from=2026-01",
                                  "/salinity-risk", "/explain?station=BT&h=1", "/metrics",
                                      "/recommendations?station=BT&crop=coconut"])
def test_endpoints_ok(client, path):
    assert client.get(path).status_code == 200


def test_forecast_observed_join(client):
    h = client.get("/forecast?station=BT").json()["horizons"]
    assert h[0]["target"] == "2026-02" and h[0]["observed"] is None


def test_unknown_month_is_404(client):
    assert client.get("/forecast?station=BT&month=1990-01").status_code == 404


def test_unknown_station_is_404(client):
    assert client.get("/forecast?station=XX").status_code == 404


def test_chat_without_index_returns_no_doc(client, monkeypatch, tmp_path):
    from mekong.api import main
    monkeypatch.setitem(main.cfg["paths"], "knowledge", str(tmp_path / "none"))
    r = client.post("/chat", json=dict(message="xin chào", station="BT"))
    assert r.status_code == 200 and r.json()["answer"] == gen.NO_DOC
