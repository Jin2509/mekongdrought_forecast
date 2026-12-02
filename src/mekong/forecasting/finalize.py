"""Chạy test ĐÚNG MỘT LẦN rồi đóng băng mô hình. Chỉ chạy sau khi đã commit prereg.yaml và gắn tag prereg-v1.

Chạy:  python -m mekong.forecasting.finalize --i-have-registered
Đầu ra: models/v1/, reports/test_results.json, metrics_test.json, test_pred_h*.csv, TEST_RUN.lock
"""
import argparse
import json
import subprocess
from datetime import datetime

import joblib
import numpy as np
import pandas as pd
import yaml

from mekong.config import ROOT, get_path, load_config, setup_logging
from mekong.forecasting import frozen
from mekong.forecasting.common import HORIZONS, classes, climatology, feature_sets, is_dry, load_full, load_ml, target_month
from mekong.forecasting.evaluate import ba, bootstrap_ci, scores, ui_metrics
from mekong.forecasting.models import DroughtClassifier, Platt, SpeiRegressor, apply_policy, decide
from mekong.salinity.sri import SriContext, fit_thresholds


def commit():
    r = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True)
    return r.stdout.strip() or "unknown"


def criteria(h, s, rules):
    """So kết quả với ngưỡng đã đăng ký trước."""
    rule, out = rules.get(f"h{h}", {}), {}
    if "ba" in rule:
        out["ba"] = s["ba"] >= rule["ba"]
    if "pod" in rule:
        out["pod"] = s["pod"] >= rule["pod"]
    if rule.get("beat_baselines"):
        out["beat_baselines"] = s["ba"] > s["persistence_ba"] and s["ba"] > s["climatology_ba"]
    out["rpss"] = s["rpss"] > rules["rpss_min"]
    out["coverage"] = rules["coverage"][0] <= s["coverage"] <= rules["coverage"][1]
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--i-have-registered", action="store_true", required=True)
    ap.add_argument("--version", default="v1")
    ap.add_argument("--config", default=None, help="config khác config.yaml (đường dẫn reports, processed riêng)")
    ap.add_argument("--prereg", default="prereg.yaml", help="file đăng ký trước của phiên bản này")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    log = setup_logging("finalize", cfg)
    reports, prereg = get_path(cfg, "reports"), ROOT / args.prereg
    lock, model_dir = reports / "TEST_RUN.lock", get_path(cfg, "models") / args.version
    if not prereg.exists():
        raise SystemExit("Chưa có prereg.yaml")
    if lock.exists() or model_dir.exists():
        raise SystemExit("Tập test đã được dùng hoặc phiên bản đã tồn tại. Không chạy lại.")
    selected = json.loads((reports / "cv_selected.json").read_text())
    rules = yaml.safe_load(prereg.read_text())["criteria"]
    lock.write_text(f"{datetime.now().isoformat()} commit={commit()}\n")   # khóa TRƯỚC khi đọc test
    model_dir.mkdir(parents=True)

    df = load_ml(cfg, include_test=True)
    dev, test = df[df["split"] != "test"].reset_index(drop=True), df[df["split"] == "test"].reset_index(drop=True)
    linear = feature_sets(dev, cfg)
    results, by_h, base, residuals, bss, oof_frames = {}, {}, {"Persistence": [], "Climatology": []}, [], {}, {}
    for h in HORIZONS:
        sel, tcol = selected[str(h)], f"target_spei3_h{h}"
        oof = pd.read_csv(reports / f"oof_h{h}.csv", parse_dates=["date"])
        oof_frames[h] = oof
        y_dev, y_spei = classes(dev[tcol]), dev[tcol].to_numpy()
        clf = DroughtClassifier(linear, sel["C"], sel["w"], sel["seasonal"]).fit(dev, y_dev)
        platt = Platt().fit(oof[["raw0", "raw1", "raw2"]].to_numpy(), classes(oof["y"]))
        clim_table = climatology(dev, h)
        reg = SpeiRegressor(linear).fit(dev, y_spei)
        bias = sel["bias"] if isinstance(sel["bias"], dict) else tuple(sel["bias"])
        joblib.dump(dict(clf=clf, platt=platt, clim=clim_table, bias=bias), model_dir / f"drought_h{h}.joblib")
        joblib.dump(dict(reg=reg), model_dir / f"spei_h{h}.joblib")

        res, tm_oof = oof["y"] - oof["spei_pred"], target_month(oof["date"], h)
        q = {}
        for dry in (True, False):
            s = is_dry(tm_oof) == dry
            q[dry] = (float(res[s].quantile(0.1)), float(res[s].quantile(0.9)))
            residuals.append(dict(h=h, dry=int(dry), q10=q[dry][0], q90=q[dry][1]))
        bss[h] = selected[str(h)]["oof"]["bss"]

        tm = target_month(test["date"], h)
        p = apply_policy(platt.predict_proba(clf.predict_proba(test)), clim_table[tm], test["month"].to_numpy(), h)
        pred, spei_hat, pers = decide(p, bias, test["month"].to_numpy()), reg.predict(test), test["spei3"].to_numpy()
        lo = spei_hat + np.where(is_dry(tm), q[True][0], q[False][0])
        hi = spei_hat + np.where(is_dry(tm), q[True][1], q[False][1])
        ys, y, dates = test[tcol].to_numpy(), classes(test[tcol]), test["date"].to_numpy()
        s = scores(ys, pred, p, clim_table[tm], spei_hat, lo, hi, pers)
        s["persistence_ba"], s["climatology_ba"] = ba(y, classes(pers)), ba(y, clim_table[tm].argmax(1))
        s["ci95"] = bootstrap_ci(dates, y, pred)
        s["ci95_vs_persistence"] = bootstrap_ci(dates, y, pred, classes(pers))
        s["ci95_vs_climatology"] = bootstrap_ci(dates, y, pred, clim_table[tm].argmax(1))
        s["pass"] = criteria(h, s, rules)
        results[f"h{h}"], by_h[h] = s, s
        base["Persistence"].append(s["persistence_ba"]); base["Climatology"].append(s["climatology_ba"])
        pd.DataFrame(dict(date=test["date"], station=test["station"], y=ys, spei_pred=spei_hat, q10=lo, q90=hi, cls=pred,
                          p0=p[:, 0], p1=p[:, 1], p2=p[:, 2])).to_csv(reports / f"test_pred_h{h}.csv", index=False)
        log.info("h%d test BA %.3f %s", h, s["ba"], s["pass"])

    pd.DataFrame(residuals).to_csv(model_dir / "oof_residuals.csv", index=False)
    (model_dir / "sri_thresholds.json").write_text(json.dumps(fit_thresholds(oof_frames, SriContext(load_full(cfg)))))
    (model_dir / "metadata.json").write_text(json.dumps(
        dict(version=args.version, commit=commit(), created=datetime.now().isoformat(), linear=linear,
             selected=selected, oof_bss=bss, trained_until=str(dev["date"].max().date())), indent=1))
    (reports / "test_results.json").write_text(json.dumps(results, indent=1))
    (reports / "metrics_test.json").write_text(json.dumps(
        ui_metrics("Test 2022-01 đến 2025-09", by_h, base), ensure_ascii=False, indent=1))
    frozen.write(model_dir)


if __name__ == "__main__":
    main()
