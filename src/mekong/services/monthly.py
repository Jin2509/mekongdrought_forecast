"""Job hàng tháng: cập nhật dữ liệu -> dự báo -> SRI -> khuyến nghị -> công bố.

Chạy:  python -m mekong.services.monthly                 job đầy đủ
       python -m mekong.services.monthly --skip-fetch --baseline     nối thông hệ thống, chưa cần mô hình
       python -m mekong.services.monthly --skip-fetch --backfill     phủ các tháng 2010 trở đi bằng dự báo out-of-sample
"""
import argparse
import json
import logging
import os
import subprocess
import sys

import pandas as pd

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.common import HORIZONS, load_full
from mekong.forecasting.predict import FC_COLS, baseline_rows, explain_rows, forecast_rows, load_bundle, ym
from mekong.rag import generate as rag_generate
from mekong.rag.extract import load_facts
from mekong.rag.retrieve import Retriever
from mekong.salinity import sri as sri_mod
from mekong.services.publish import publish, write_shared
from mekong.services.recommend import apply_rules, attach_evidence, context, fact_index, load_agri, load_rules

log = logging.getLogger("mekong.monthly")
STEPS = ["mekong.ingestion.open_meteo", "mekong.ingestion.external", "mekong.quality.validate", "mekong.features.build"]


class Producer:
    def __init__(self, cfg, full, bundle, explain=False):
        self.cfg, self.full, self.bundle = cfg, full, bundle
        self.ctx, self.rules, self.agri = sri_mod.SriContext(full), load_rules(), load_agri(cfg)
        self.facts = fact_index(load_facts(cfg))
        self.serving = get_path(cfg, "serving", mkdir=True)
        self.stations = [s["id"] for s in cfg["stations"]]
        self.coastal = {s["id"]: int(s["zone"] == "coastal") for s in cfg["stations"]}
        self.bss_h2 = bundle["meta"]["oof_bss"]["2"] if bundle else -1.0
        self.thresholds = self._thresholds()
        self.retriever, self.cache = self._rag(explain)

    def _rag(self, explain):
        """Chế độ llm: sinh giải thích bằng Claude, cần chỉ mục và khóa API; thiếu thì vẫn công bố với căn cứ từ fact.
        Chế độ extractive (mặc định) không cần gì ngoài facts.csv nên không dựng retriever."""
        if not explain or self.cfg["rag"].get("mode", "extractive") != "llm":
            return None, {}
        if not (get_path(self.cfg, "knowledge") / "index" / "chunks.jsonl").exists():
            log.warning("chưa có chỉ mục RAG, bỏ qua giải thích")
            return None, {}
        if not os.environ.get("ANTHROPIC_API_KEY"):
            log.warning("thiếu ANTHROPIC_API_KEY, bỏ qua giải thích RAG")
            return None, {}
        return Retriever(self.cfg), rag_generate.load_cache(self.cfg)

    def _thresholds(self):
        if self.bundle:
            path = get_path(self.cfg, "models") / self.bundle["meta"]["version"] / "sri_thresholds.json"
            return json.loads(path.read_text())
        tr = self.full[(self.full["split"] == "train") & self.full["spei3"].notna()]    # chế độ nối thông
        frames = {h: tr.assign(spei_pred=tr["spei3"]) for h in HORIZONS}
        return sri_mod.fit_thresholds(frames, self.ctx)

    def produce(self, month, fc, explain, move_latest=True, with_text=True):
        tmp = self.serving / f".tmp-{month}"
        tmp.mkdir(parents=True, exist_ok=True)
        risk = sri_mod.compute(fc, self.ctx, self.thresholds)
        fc[FC_COLS].to_csv(tmp / "forecast.csv", index=False)
        risk.to_csv(tmp / "salinity_risk.csv", index=False)
        explain.to_csv(tmp / "explain.csv", index=False)
        cal_month, provinces, rec = int(month[5:]), self.agri["provinces"], {}
        use_rag = with_text and self.retriever is not None
        for st in self.stations:
            ctx = context(fc[fc["station"] == st], cal_month, self.coastal[st], self.bss_h2)
            actions = apply_rules(self.rules, ctx, provinces.get(st, []), self.agri, self.facts)
            if with_text:
                attach_evidence(actions, self.rules, st, self.facts)
            if use_rag:
                rag_generate.attach_explanations(actions, st, self.retriever, self.cfg, cache=self.cache)
            rec[st] = dict(crops=provinces.get(st, []), actions=actions)
        if use_rag:
            rag_generate.save_cache(self.cfg, self.cache)
        (tmp / "recommendations.json").write_text(json.dumps(rec, ensure_ascii=False))
        publish(tmp, month, self.serving, self.stations, move_latest)


def latest_issue(full, required):
    """Tháng mới nhất có đủ đặc trưng ở mọi trạm."""
    ok = full[full[required].notna().all(axis=1)].groupby("date")["station"].nunique()
    return ok[ok == full["station"].nunique()].index.max()


def backfill(p, cfg):
    """Tháng trong CV và test dùng dự báo out-of-sample đã lưu, không dùng mô hình đã học các tháng đó."""
    reports, frames = get_path(cfg, "reports"), []
    for h in HORIZONS:
        for name in (f"oof_h{h}.csv", f"test_pred_h{h}.csv"):
            if not (reports / name).exists():
                continue
            d = pd.read_csv(reports / name, parse_dates=["date"])
            frames.append(pd.DataFrame(dict(
                issued=ym(d["date"]), station=d["station"], h=h, target=ym(d["date"] + pd.DateOffset(months=h)), q10=d["q10"],
                q50=d["spei_pred"], q90=d["q90"], p_drought=d["p0"], p_normal=d["p1"], p_wet=d["p2"], cls=d["cls"])))
    allfc = pd.concat(frames, ignore_index=True)
    n = 0
    for month, fc in allfc.groupby("issued"):
        if len(fc) == 3 * len(p.stations):
            rows = p.full[p.full["date"] == pd.Timestamp(f"{month}-01")]
            p.produce(month, fc.reset_index(drop=True), explain_rows(rows, p.bundle), move_latest=False, with_text=False)
            n += 1
    return n


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-fetch", action="store_true")
    ap.add_argument("--baseline", action="store_true")
    ap.add_argument("--backfill", action="store_true")
    ap.add_argument("--month", help="YYYY-MM, mặc định là tháng mới nhất đủ dữ liệu")
    args = ap.parse_args(argv)
    cfg = load_config()
    log = setup_logging("monthly", cfg)
    if not args.skip_fetch:
        for mod in STEPS:
            subprocess.run([sys.executable, "-m", mod], check=True)
    full = load_full(cfg)
    bundle = None if args.baseline else load_bundle(cfg)
    p = Producer(cfg, full, bundle, explain=True)
    write_shared(cfg, full)
    if args.backfill:
        log.info("đã phủ %d tháng", backfill(p, cfg))
    required = bundle["meta"]["linear"] if bundle else ["spei3", "q_TC_anom", "easterly_wind"]
    issue = pd.Timestamp(f"{args.month}-01") if args.month else latest_issue(full, required)
    rows = full[full["date"] == issue].reset_index(drop=True)
    if bundle:
        fc, explain = forecast_rows(rows, bundle), explain_rows(rows, bundle)
    else:
        fc, explain = baseline_rows(rows, full[(full["split"] == "train") & full["target_spei3_h3"].notna()]), pd.DataFrame(
            columns=["station", "h", "feature", "label", "raw", "shap", "base", "prediction"])
    month = issue.strftime("%Y-%m")
    p.produce(month, fc, explain)
    log.info("đã công bố %s", month)


if __name__ == "__main__":
    main()
