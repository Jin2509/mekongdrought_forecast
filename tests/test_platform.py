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


ACTION = dict(rule_id="durian_store", query="độ mặn sầu riêng", title="Trữ nước ngọt", explanation=None, sources=[])


class CountingClaude(FakeClaude):
    def __init__(self, **kw):
        super().__init__(**kw)
        inner, self.calls = self.beta.messages.create, 0

        def create(**args):
            self.calls += 1
            return inner(**args)
        self.beta = NS(messages=NS(create=create))


def test_explain_action_cites_document(tmp_path):
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    res = gen.explain_action(ACTION, "BT", Retriever(cfg), cfg, FakeClaude())
    assert res["status"] == "ok" and res["text"] == "Trả lời" and res["sources"][0]["title"].startswith("Sầu riêng")


def test_explain_action_without_citation_has_no_text(tmp_path):
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    res = gen.explain_action(ACTION, "BT", Retriever(cfg), cfg, FakeClaude(cite=False))
    assert res["status"] == "no_citation" and res["text"] is None


def test_explain_action_api_error_is_not_cached(tmp_path):
    import anthropic
    import httpx

    def broken(**_):
        raise anthropic.APIConnectionError(request=httpx.Request("POST", "https://api.anthropic.com/v1/messages"))
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    cache = {}
    res = gen.explain_action(ACTION, "BT", Retriever(cfg), cfg, NS(beta=NS(messages=NS(create=broken))), cache)
    assert res["status"] == "error" and res["text"] is None and cache == {}


def test_explain_cache_avoids_second_call(tmp_path):
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    client, cache = CountingClaude(), {}
    retriever = Retriever(cfg)
    gen.explain_action(ACTION, "BT", retriever, cfg, client, cache)
    gen.explain_action(ACTION, "BT", retriever, cfg, client, cache)
    assert client.calls == 1


def test_attach_explanations_keeps_none_on_failure(tmp_path):
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    ok = gen.attach_explanations([dict(ACTION)], "BT", Retriever(cfg), cfg, FakeClaude())
    no = gen.attach_explanations([dict(ACTION)], "BT", Retriever(cfg), cfg, FakeClaude(cite=False))
    assert ok[0]["explanation"] == "Trả lời" and len(ok[0]["sources"]) == 1
    assert no[0]["explanation"] is None and no[0]["sources"] == []


def test_explain_cache_is_invalidated_by_index_change(tmp_path):
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    gen.save_cache(cfg, {"durian_store|BT": dict(status="ok", text="cũ", sources=[])})
    assert "durian_store|BT" in gen.load_cache(cfg)
    chunks = tmp_path / "index" / "chunks.jsonl"
    chunks.write_text(chunks.read_text(encoding="utf-8") + "\n", encoding="utf-8")   # đổi nội dung chỉ mục làm đổi mã băm
    assert gen.load_cache(cfg) == {}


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
                                  "Recommendations", "ChatReply", "SearchConfig", "OofScores", "TestScores", "LogLoss",
                                  "TrainingSummary", "RocCurve", "SpeiStationScores", "SpeiScores", "HorizonReport",
                                  "SpeiPoint", "Report", "Meta", "ForwardGate", "ForwardHorizon", "ForwardReport"])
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
    monkeypatch.setattr(main.store, "window", None)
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


def test_report_rebuilds_when_sources_change(tmp_path, monkeypatch):
    from mekong.config import load_config
    from mekong.services import report
    cfg = load_config()
    if any(not p.exists() for p in report._sources(cfg)):
        pytest.skip("chưa có reports/ và models/v1 đã đóng băng")
    calls = []
    monkeypatch.setattr(report, "build", lambda c: calls.append(1) or {"n": len(calls)})
    cache = report.ReportCache(cfg)
    assert cache.get() == cache.get() == {"n": 1}
    stamps = iter([1.0, 2.0])
    monkeypatch.setattr(report, "_stamp", lambda c: next(stamps))
    assert cache.get()["n"] == 2 and cache.get()["n"] == 3


def test_report_payload_matches_schema():
    from mekong.api import schemas
    from mekong.config import load_config
    from mekong.services import report
    cfg = load_config()
    if any(not p.exists() for p in report._sources(cfg)):
        pytest.skip("chưa có reports/ và models/v1 đã đóng băng")
    out = schemas.Report.model_validate(report.build(cfg))
    assert [h.h for h in out.horizons] == [1, 2, 3]
    assert sum(p.split == "test" for p in out.speiSeries) == sum(h.test.n for h in out.horizons)


def test_issue_window_limits_months_to_test_period(client, monkeypatch):
    from mekong.api import main
    monkeypatch.setattr(main.store, "window", ("2025-01", "2025-12"))
    assert client.get("/forecast?station=BT&month=2026-01").status_code == 404
    monkeypatch.setattr(main.store, "window", ("2026-01", "2026-12"))
    assert client.get("/meta").json() == {"firstIssue": "2026-01", "latest": "2026-01", "testEnd": main.store.test_end}
    assert client.get("/forecast?station=BT").json()["issued"] == "2026-01"


def test_nino34_is_opt_in_and_uses_current_month(tmp_path):
    from mekong.features.build import add_features
    from mekong.features.external import load_nino34
    (tmp_path / "n.txt").write_text("YR MON NINO1+2 ANOM NINO3 ANOM NINO4 ANOM NINO3.4 ANOM\n"
                                    "2026 1 1 0 1 0 1 0 26.6 -0.54\n2026 2 1 0 1 0 1 0 26.9 -0.20\n")
    s = load_nino34(tmp_path / "n.txt")
    assert s.loc["2026-02-01"] == -0.20
    fcfg = dict(lag_vars=[], lags=[1], target_scale=3, horizons=[1], drought_threshold=-1.0)
    base = pd.DataFrame(dict(date=pd.to_datetime(["2026-01-01", "2026-02-01"]), station="BT", oni=[0.0, 0.0], dmi=[0.0, 0.0],
                             spei3=[0.0, 0.0]))
    assert "nino34_lag1" not in add_features(base, fcfg).columns
    out = add_features(base.assign(nino34=s.to_numpy()), fcfg)
    assert out["nino34"].tolist() == [-0.54, -0.20] and out["nino34_lag1"].iloc[1] == -0.54


# ---------------------------------------------------------------- trích tri thức (facts)
from mekong.rag import extract as ex  # noqa: E402
from mekong.services.recommend import fact_index  # noqa: E402

FACT = dict(crop="durian", topic="salinity_threshold", statement="Sầu riêng bị hại khi mặn vượt 0,5 g/l", action="",
            condition="", value=0.5, value_high=None, unit="permille", quote="Sầu riêng bị hại khi độ mặn vượt 0,5 g/l.", page=1)


class FakeExtractor:
    def __init__(self, facts):
        self.calls = 0
        msg = NS(stop_reason="end_turn", usage=NS(input_tokens=100, output_tokens=10),
                 content=[NS(type="text", text=json.dumps({"facts": facts}, ensure_ascii=False))])

        def create(**kw):
            self.calls += 1
            return msg
        self.beta = NS(messages=NS(create=create))


def test_verify_accepts_verbatim_quote_and_fixes_page():
    pages = ["Trang đầu.", "Điều 1.  Sầu riêng bị hại khi độ mặn\nvượt 0,5 g/l. Hết."]
    assert ex.verify(FACT, pages) == (True, "", 2)


def test_verify_rejects_invented_quote_and_number():
    pages = ["Sầu riêng bị hại khi độ mặn vượt 0,5 g/l."]
    assert ex.verify(dict(FACT, quote="Sầu riêng chết khi độ mặn vượt 0,5 g/l."), pages)[1] == "quote_not_in_document"
    assert ex.verify(dict(FACT, value=1.0), pages)[1] == "value_not_in_quote"


def test_number_forms_vietnamese():
    assert {"0,5", "0.5"} <= ex.number_forms(0.5) and "1.100" in ex.number_forms(1100)


def test_extract_run_keeps_review_and_uses_cache(tmp_path):
    cfg = rag_cfg(tmp_path)
    bad = dict(FACT, quote="Câu này không có trong văn bản nào cả.")
    fake = FakeExtractor([FACT, bad])
    status, kept, rejected = ex.run(cfg, doc_ids=["A"], client=fake)
    assert status == {"A": "ok"} and (kept, rejected) == (1, 1)
    facts = pd.read_csv(tmp_path / "facts.csv", dtype=str).fillna("")
    facts.loc[0, "approve"] = "1"
    facts.to_csv(tmp_path / "facts.csv", index=False)
    ex.run(cfg, doc_ids=["A"], client=fake)
    assert fake.calls == 1                                   # lần hai dùng cache
    approved = ex.load_facts(cfg)
    assert len(approved) == 1 and approved.iloc[0]["page"] == "1"


def test_rule_cites_approved_fact_only():
    row = dict(fact_id="A-1", title="Tài liệu A", page="3", url="u", quote="Sầu riêng bị hại khi độ mặn vượt 0,5 g/l.")
    rule = dict(id="r", crop="durian", priority=1, when=[], title="t", why="w", query="q", sources=["fact:A-1", "fact:B-2"])
    out = apply_rules([rule], {}, ["durian"], AGRI, fact_index(pd.DataFrame([row])))
    assert [s["title"] for s in out[0]["sources"]] == ["Tài liệu A (tr. 3)"]


def test_rules_reference_existing_approved_facts():
    known = fact_index(ex.load_facts(CFG))
    missing = [k for r in RULES for k in r["sources"] if k.startswith("fact:") and k[5:] not in known]
    assert not missing, missing


def test_import_drafts_verifies_and_check_detects_edit(tmp_path):
    cfg = rag_cfg(tmp_path)
    drafts = tmp_path / "drafts.json"
    drafts.write_text(json.dumps([dict(FACT, doc_id="A"), dict(FACT, doc_id="A", quote="Câu bịa không có trong tài liệu A.")],
                                 ensure_ascii=False), encoding="utf-8")
    kept, bad = ex.import_drafts(cfg, drafts)
    assert kept == 1 and bad[0]["reason"] == "quote_not_in_document"
    assert ex.check(cfg) == []
    facts = pd.read_csv(tmp_path / "facts.csv", dtype=str).fillna("")
    facts.loc[0, "quote"] = "Sầu riêng bị hại khi độ mặn vượt 5 g/l."
    facts.to_csv(tmp_path / "facts.csv", index=False)
    assert ex.check(cfg)[0][1] == "quote_not_in_document"


EVIDENCE_FACTS = {
    "f1": dict(fact_id="f1", crop="durian", topic="irrigation", statement="Giảm 20% mức tưới khi mặn.", quote="giảm 20%",
               title="Bài báo", page="8", url="u1", provinces="DBSCL", effective_date="2026", value="20"),
    "f2": dict(fact_id="f2", crop="durian", topic="monitoring", statement="Đo mặn trước khi tưới.", quote="đo mặn",
               title="Bộ", page="1", url="u2", provinces="VL", effective_date="2026", value=""),
    "f3": dict(fact_id="f3", crop="rice", topic="irrigation", statement="Không liên quan.", quote="x",
               title="Bộ", page="1", url="u3", provinces="DBSCL", effective_date="2026", value=""),
}


def test_attach_evidence_matches_crop_topic_and_province():
    rule = dict(id="r", crop="durian", priority=1, when=[], title="t", why="w", query="q", sources=[],
                evidence=dict(crops=["durian"], topics=["irrigation", "monitoring"]))
    actions = apply_rules([rule], {}, ["durian"], AGRI)
    from mekong.services.recommend import attach_evidence
    attach_evidence(actions, [rule], "BT", EVIDENCE_FACTS)          # f2 chỉ cho VL
    assert actions[0]["explanation"] == "Giảm 20% mức tưới khi mặn." and actions[0]["sources"][0]["note"] == "giảm 20%"
    actions = apply_rules([rule], {}, ["durian"], AGRI)
    attach_evidence(actions, [rule], "VL", EVIDENCE_FACTS)
    assert [s["source"] for s in actions[0]["sources"]] == ["u1", "u2"]


def test_every_rule_with_actions_declares_evidence():
    assert [r["id"] for r in RULES if not r.get("default") and "evidence" not in r] == []


def test_extractive_answer_quotes_document_without_llm(tmp_path):
    from mekong.rag import extractive
    cfg = rag_cfg(tmp_path)
    build_index(cfg)
    a = extractive.answer("độ mặn sầu riêng", "BT", Retriever(cfg), {}, cfg)
    assert a["status"] == "ok" and "Sầu riêng bị hại" in a["answer"] and a["sources"][0]["title"].startswith("Sầu riêng")


def test_extractive_refuses_out_of_corpus(tmp_path):
    from mekong.rag import extractive
    cfg = rag_cfg(tmp_path, min_score=2.0)
    build_index(cfg)
    assert extractive.answer("giá vàng hôm nay", None, Retriever(cfg), {}, cfg)["status"] == "no_document"


def test_import_skips_documents_not_in_manifest(tmp_path):
    cfg = rag_cfg(tmp_path)
    drafts = tmp_path / "drafts.json"
    drafts.write_text(json.dumps([dict(FACT, doc_id="A"), dict(FACT, doc_id="CHUA_NAP")], ensure_ascii=False), encoding="utf-8")
    kept, bad = ex.import_drafts(cfg, drafts)
    assert kept == 1 and [b["reason"] for b in bad] == ["doc_not_in_manifest"]
