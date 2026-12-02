"""Số liệu cho trang Số liệu của website, dựng trực tiếp từ reports/ và models/v1 mỗi khi các file nguồn thay đổi.

API gọi ReportCache.get(); chạy lại train, finalize hay diagnostics là lần tải trang sau thấy số mới, không cần build
lại website. Chỉ đọc, không huấn luyện và không chạy lại test.

Nguồn: reports/{cv_summary.csv, cv_selected.json, test_results.json, test_diagnostics.json, oof_h*.csv,
       test_pred_h*.csv}, prereg.yaml, models/v1/{metadata.json, drought_h*.joblib};
       reports/forward/ nếu đã chạy mekong.forecasting.forward
"""
import json
from datetime import datetime

import numpy as np
import pandas as pd
import yaml

from mekong.config import ROOT, get_path
from mekong.forecasting.common import HORIZONS, classes, target_month
from mekong.forecasting.predict import load_bundle
from mekong.storage.store import NotFound

MAX_GAP = 0.15          # quy tắc chọn mô hình trong prereg.yaml: train - CV <= 0,15
EPS = 1e-6


def _r(x, n=4):
    return None if x is None or not np.isfinite(x) else round(float(x), n)


def log_loss(p, y):
    """Cross-entropy trung bình -log p(lớp thật)."""
    return float(-np.mean(np.log(np.clip(p[np.arange(len(y)), y], EPS, 1))))


def roc(score, positive):
    """Đường ROC của xác suất Hạn: một điểm cho mỗi giá trị điểm khác nhau, AUC theo hình thang."""
    order = np.argsort(-score, kind="stable")
    s, pos = score[order], positive[order]
    n_pos, n_neg = int(pos.sum()), int((~pos).sum())
    tp, fp = np.cumsum(pos), np.cumsum(~pos)
    last = np.r_[s[1:] != s[:-1], True]
    fpr = np.r_[0.0, fp[last] / n_neg]
    tpr = np.r_[0.0, tp[last] / n_pos]
    auc = float(np.sum(np.diff(fpr) * (tpr[1:] + tpr[:-1]) / 2))
    return dict(points=[[_r(a, 3), _r(b, 3)] for a, b in zip(fpr, tpr)], auc=_r(auc, 3), positives=n_pos, negatives=n_neg)


def _persistence(t, h):
    """SPEI-3 tại tháng phát hành của từng dòng: y của dòng phát hành sớm hơn h tháng cùng trạm."""
    return t.sort_values(["station", "date"]).groupby("station")["y"].shift(h).reindex(t.index)


def spei_scores(t, h):
    """So SPEI-3 dự báo (q50) với SPEI-3 thật trên tập test: toàn vùng và từng trạm, kèm Persistence."""
    t = t.assign(pers=_persistence(t, h))

    def block(g):
        known = g["pers"].notna()
        err = g["spei_pred"] - g["y"]
        return dict(
            r=_r(np.corrcoef(g["y"], g["spei_pred"])[0, 1]), rmse=_r(np.sqrt(np.mean(err ** 2))), bias=_r(err.mean()),
            coverage=_r(((g["y"] >= g["q10"]) & (g["y"] <= g["q90"])).mean()),
            hitRate=_r((g["cls"] == classes(g["y"])).mean()),
            persistenceR=_r(np.corrcoef(g["y"][known], g["pers"][known])[0, 1]),
            persistenceRmse=_r(np.sqrt(np.mean((g["y"][known] - g["pers"][known]) ** 2))))

    stations = [dict(station=s, **block(g)) for s, g in t.groupby("station")]
    return dict(block(t), stations=stations)


def spei_series(t, h, split):
    target = (t["date"] + pd.DateOffset(months=h)).dt.strftime("%Y-%m")
    return [dict(station=s, h=h, target=m, split=split, observed=_r(y, 3), q10=_r(lo, 3), q50=_r(mid, 3), q90=_r(hi, 3))
            for s, m, y, lo, mid, hi in zip(t["station"], target, t["y"], t["q10"], t["spei_pred"], t["q90"])]


GATE_LABELS = dict(frozen="Mô hình đóng băng không đổi", locked="File đã khóa giữ nguyên",
                   data="Dữ liệu tải lại khớp bảng gốc", replication="Tái lập đúng dự báo tập test")


def _gate_detail(name, g):
    if name == "locked":
        return f"{g['files']} file, {len(g['changed'])} file đổi"
    if name == "data":
        return f"{g['rows']} dòng, lệch SPEI lớn nhất {max(g['max_abs_diff'].values()):.1e}"
    if name == "replication":
        return ", ".join(f"h{h}: {v['rows']} dòng, {v['cls_mismatch']} lớp lệch" for h, v in g["horizons"].items())
    return "mã băm khớp FROZEN.sha256"


def forward_report(cfg):
    """Kết quả mekong.forecasting.forward nếu đã chạy: cổng kiểm tra, độ đo theo tầm và chuỗi SPEI-3."""
    d = get_path(cfg, "reports") / "forward"
    path = d / "forward_results.json"
    if not path.exists():
        return None, []
    res = json.loads(path.read_text())
    horizons, series = [], []
    for h in HORIZONS:
        s = res["horizons"][f"h{h}"]
        horizons.append(dict(h=h, n=int(s.get("n", 0)), droughts=int(s.get("droughts", 0)), accuracy=_r(s.get("accuracy")),
                             ba=_r(s.get("ba")), pod=_r(s.get("pod")), far=_r(s.get("far")), r=_r(s.get("r")),
                             rmse=_r(s.get("rmse")), coverage=_r(s.get("coverage")), persistenceR=_r(s.get("persistence_r")),
                             persistenceRmse=_r(s.get("persistence_rmse")), persistenceBa=_r(s.get("persistence_ba")),
                             observedMonths=len(s.get("issue_months", []))))
        f = pd.read_csv(d / f"forward_pred_h{h}.csv", parse_dates=["date"])
        series += spei_series(f, h, "forward")
    gates = [dict(name=k, label=GATE_LABELS.get(k, k), ok=bool(g["ok"]), detail=_gate_detail(k, g)) for k, g in res["gates"].items()]
    return dict(created=res["created"], issueMonths=res["issue_months"], issueWindow=res["issue_window"],
                observedUntil=res["observed_until"], gates=gates, horizons=horizons), series


def _json(path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def salinity_report(cfg):
    """Kiểm tra định tính SRI (python -m mekong.salinity.sri --check): ngưỡng và tỉ lệ mức Cao theo năm."""
    res = _json(get_path(cfg, "reports") / "sri_check.json")
    if not res:
        return None
    th = res["thresholds"]
    return dict(p60=_r(th["p60"]), p85=_r(th["p85"]), n=int(th["n"]),
                years=[dict(year=y["year"], n=y["n"], highShare=_r(y["high_share"]), isEvent=bool(y["is_event"]))
                       for y in res.get("years", [])],
                events=[dict(year=int(k), n=v["n"], highShare=_r(v["high_share"]), isEvent=True) for k, v in res["events"].items()])


def rag_report(cfg):
    """Kho tri thức và đánh giá truy hồi (python -m mekong.rag.evaluate --no-llm)."""
    res = _json(get_path(cfg, "reports") / "rag_eval.json")
    if not res:
        return None
    knowledge = get_path(cfg, "knowledge")
    manifest = knowledge / "manifest.csv"
    chunks = knowledge / "index" / "chunks.jsonl"
    facts = knowledge / "facts.csv"
    fact_table = pd.read_csv(facts, dtype=str).fillna("") if facts.exists() else pd.DataFrame(columns=["approve"])
    return dict(
        mode=cfg["rag"].get("mode", "extractive"), minScore=_r(cfg["rag"]["min_score"]), topK=int(cfg["rag"]["top_k"]),
        documents=int(len(pd.read_csv(manifest))) if manifest.exists() else 0,
        chunks=sum(1 for _ in chunks.open(encoding="utf-8")) if chunks.exists() else 0,
        facts=int((fact_table["approve"] == "1").sum()),
        questionsIn=int(res["n_in"]), questionsOut=int(res["n_out"]), hit5=_r(res["hit5"]), mrr=_r(res["mrr"]),
        refusedOut=int(res["refuse_out"]), falseRefusalIn=_r(res["false_refuse_in"]),
        citedRate=_r(res.get("cited_rate")))


def acceptance_report(cfg):
    """Các cổng nghiệm thu tự động (python -m mekong.acceptance W1 | W2), mỗi mốc một danh sách cổng."""
    weeks = []
    for path in sorted(get_path(cfg, "reports").glob("acceptance_W*.json")):
        gates = _json(path) or []
        weeks.append(dict(week=path.stem.split("_", 1)[1],
                          gates=[dict(name=g["gate"], ok=bool(g["ok"]), detail=str(g["detail"])) for g in gates]))
    return weeks


def build(cfg):
    reports = get_path(cfg, "reports")
    selected = json.loads((reports / "cv_selected.json").read_text())
    test = json.loads((reports / "test_results.json").read_text())
    prereg = yaml.safe_load((ROOT / "prereg.yaml").read_text(encoding="utf-8"))
    bundle = load_bundle(cfg)
    search = [dict(h=int(r.h), c=float(r.C), w=float(r.w), oofBa=_r(r.oof_ba), trainBa=_r(r.train_ba), gap=_r(r.gap),
                   isSelected=bool(selected[str(int(r.h))]["C"] == r.C and selected[str(int(r.h))]["w"] == r.w))
              for r in pd.read_csv(reports / "cv_summary.csv").itertuples()]
    horizons, series = [], []
    for h in HORIZONS:
        o, s = selected[str(h)]["oof"], test[f"h{h}"]
        oof = pd.read_csv(reports / f"oof_h{h}.csv", parse_dates=["date"])
        t = pd.read_csv(reports / f"test_pred_h{h}.csv", parse_dates=["date"])
        y = classes(t["y"])
        model = bundle["drought"][h]
        pairs = model["clf"].models_.values()
        confusion = s["confusion"]
        horizons.append(dict(
            h=h,
            oof=dict(ba=_r(o["ba"]), ci95=[_r(x) for x in o["ci95"]], accuracy=_r(o["accuracy"])),
            test=dict(n=int(s["n"]), accuracy=_r(s["accuracy"]), ba=_r(s["ba"]), ci95=[_r(x) for x in s["ci95"]],
                      pod=_r(s["pod"]), far=_r(s["far"]), csi=_r(s["csi"]), hss=_r(s["hss"]),
                      persistenceBa=_r(s["persistence_ba"]), climatologyBa=_r(s["climatology_ba"]),
                      baGainCi95=[_r(x) for x in s["ci95_vs_persistence"]], confusion=confusion,
                      recall=[_r(row[i] / max(sum(row), 1)) for i, row in enumerate(confusion)]),
            training=dict(
                ffnnWeight=float(model["clf"].w),
                lossCurve=next(([_r(v, 5) for v in p.ffnn[-1].loss_curve_] for p in pairs if p.w > 0), []),
                logitIterations=[int(p.logit[-1].n_iter_[0]) for p in pairs],
                logLoss=dict(oof=_r(log_loss(oof[["p0", "p1", "p2"]].to_numpy(), classes(oof["y"]))),
                             test=_r(log_loss(t[["p0", "p1", "p2"]].to_numpy(), y)),
                             climatology=_r(log_loss(model["clim"][target_month(t["date"], h)], y)),
                             uniform=_r(np.log(3)))),
            roc=roc(t["p0"].to_numpy(), y == 0),
            spei=spei_scores(t, h)))
        series += spei_series(t, h, "test")
    forward, forward_series = forward_report(cfg)
    return dict(
        updated=datetime.fromtimestamp(_stamp(cfg)).strftime("%Y-%m-%d %H:%M"),
        testEnd=prereg["test_period"][1], forward=forward,
        testPeriod=prereg["test_period"], target=float(prereg["criteria"]["h1"]["ba"]), maxGap=MAX_GAP,
        stations=int(pd.read_csv(reports / "test_pred_h1.csv")["station"].nunique()),
        features=len(bundle["meta"]["linear"]),
        search=search, horizons=horizons, speiSeries=series + forward_series,
        salinity=salinity_report(cfg), rag=rag_report(cfg), acceptance=acceptance_report(cfg))


def _sources(cfg):
    reports, models = get_path(cfg, "reports"), get_path(cfg, "models") / "v1"
    names = ["cv_summary.csv", "cv_selected.json", "test_results.json", "test_diagnostics.json"]
    names += [f"{p}_h{h}.csv" for h in HORIZONS for p in ("oof", "test_pred")]
    return [reports / n for n in names] + [ROOT / "prereg.yaml", models / "metadata.json", models / "FROZEN.sha256"]


def _optional_sources(cfg):
    reports, knowledge = get_path(cfg, "reports"), get_path(cfg, "knowledge")
    d = reports / "forward"
    return ([d / "forward_results.json"] + [d / f"forward_pred_h{h}.csv" for h in HORIZONS]
            + [reports / "sri_check.json", reports / "rag_eval.json", knowledge / "manifest.csv", knowledge / "facts.csv",
               knowledge / "index" / "chunks.jsonl"] + sorted(reports.glob("acceptance_W*.json")))


def _stamp(cfg):
    missing = [p for p in _sources(cfg) if not p.exists()]
    if missing:
        raise NotFound(f"Chưa có kết quả đánh giá: thiếu {', '.join(p.name for p in missing)}")
    return max(p.stat().st_mtime for p in _sources(cfg) + [p for p in _optional_sources(cfg) if p.exists()])


class ReportCache:
    """Giữ bản đã dựng; dựng lại khi một file nguồn có thời điểm sửa mới hơn."""

    def __init__(self, cfg):
        self.cfg, self._stamp, self._value = cfg, None, None

    def get(self):
        stamp = _stamp(self.cfg)
        if stamp != self._stamp:
            self._value, self._stamp = build(self.cfg), stamp
        return self._value
