"""Chọn cấu hình bằng OOF 10 fold. KHÔNG đọc tập test.

Chạy:  python -m mekong.forecasting.train
Đầu ra: reports/oof_h{1,2,3}.csv, cv_summary.csv, cv_selected.json, metrics_cv.json
"""
import argparse
import json

import numpy as np
import pandas as pd

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.common import HORIZONS, classes, climatology, feature_sets, folds, is_dry, load_ml, target_month
from mekong.forecasting.evaluate import ba, bootstrap_ci, scores, ui_metrics
from mekong.forecasting.models import ISSUE_DRY, DroughtClassifier, Platt, SpeiRegressor, apply_policy, decide

GRID = [(C, w) for C in (0.001, 0.003, 0.01) for w in (0.0, 0.5)]   # w: tỉ trọng FFNN trong ensemble
GAP_LIMIT = 0.15
BIAS_GRID = np.round(np.arange(-2, 2.01, 0.2), 1)
SEASON_BIAS_GRID = np.round(np.arange(-3, 3.01, 0.2), 1)   # h3: xác suất phẳng hơn, lưới ±2 chạm biên


def tune_bias(p, y, min_recall=0.6, grid=BIAS_GRID):
    """b có BA OOF lớn nhất trong các b đạt recall Hạn; hòa thì chọn b gần 0."""
    best, best_key = (0.0, 0.0), (-1.0, 0.0)
    fallback, fallback_key = (0.0, 0.0), (-1.0, 0.0)
    for bd in grid:
        for bw in grid:
            pred = decide(p, (bd, bw))
            key = (round(ba(y, pred), 4), -(abs(bd) + abs(bw)))
            if key > fallback_key:
                fallback, fallback_key = (float(bd), float(bw)), key
            if (pred[y == 0] == 0).mean() >= min_recall and key > best_key:
                best, best_key = (float(bd), float(bw)), key
    return best if best_key[0] >= 0 else fallback


def tune_bias_by_season(p, y, issue_month):
    """h3: dò riêng một cặp b cho mỗi mùa phát hành, mỗi mùa vẫn phải đạt recall Hạn."""
    dry = np.isin(issue_month, ISSUE_DRY)
    return {"dry": tune_bias(p[dry], y[dry], grid=SEASON_BIAS_GRID),
            "wet": tune_bias(p[~dry], y[~dry], grid=SEASON_BIAS_GRID)}


def bias_columns(bias):
    """Cột bias trong cv_summary.csv cho cả dạng cặp và dạng theo mùa."""
    if isinstance(bias, dict):
        return dict(bias_drought=f"khô {bias['dry'][0]} / mưa {bias['wet'][0]}", bias_wet=f"khô {bias['dry'][1]} / mưa {bias['wet'][1]}")
    return dict(bias_drought=bias[0], bias_wet=bias[1])


def run_oof(df, h, C, w, linear, cfg):
    tcol = f"target_spei3_h{h}"
    y_spei, y = df[tcol].to_numpy(), classes(df[tcol])
    n = len(df)
    raw, clim, spei, fold_id, train_ba = np.full((n, 3), np.nan), np.full((n, 3), np.nan), np.full(n, np.nan), np.full(n, -1), []
    tm = target_month(df["date"], h)
    for k, (_, tr, te) in enumerate(folds(df, cfg)):
        d_tr, y_tr = df.loc[tr], y[tr]
        clf = DroughtClassifier(linear, C, w, seasonal=h == 3).fit(d_tr, y_tr)
        raw[te] = clf.predict_proba(df.loc[te])
        train_ba.append(ba(y_tr, clf.predict_proba(d_tr).argmax(1)))
        clim[te] = climatology(d_tr, h)[tm[te]]
        spei[te] = SpeiRegressor(linear).fit(d_tr, y_spei[tr]).predict(df.loc[te])
        fold_id[te] = k
    m = fold_id >= 0
    p = np.full((n, 3), np.nan)
    for k in np.unique(fold_id[m]):          # hiệu chỉnh bỏ fold: học trên các fold khác
        other = m & (fold_id != k)
        p[fold_id == k] = Platt().fit(raw[other], y[other]).predict_proba(raw[fold_id == k])
    p[m] = apply_policy(p[m], clim[m], df.loc[m, "month"].to_numpy(), h)
    return dict(m=m, raw=raw, p=p, clim=clim, spei=spei, fold=fold_id, train_ba=float(np.mean(train_ba)), y=y, y_spei=y_spei)


def intervals(y_spei, spei, tm):
    """q10, q90 từ phân phối sai số OOF theo mùa của tháng đích."""
    res, q10, q90 = y_spei - spei, np.zeros(len(spei)), np.zeros(len(spei))
    for dry in (True, False):
        s = is_dry(tm) == dry
        q10[s], q90[s] = spei[s] + np.quantile(res[s], 0.1), spei[s] + np.quantile(res[s], 0.9)
    return q10, q90


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default=None, help="config khác config.yaml, ví dụ của một biến thể v2")
    cfg = load_config(ap.parse_args(argv).config)
    log = setup_logging("train", cfg)
    out = get_path(cfg, "reports", mkdir=True)
    df = load_ml(cfg)
    assert "test" not in set(df["split"])
    linear = feature_sets(df, cfg)
    rows, selected, by_h, base = [], {}, {}, {"Persistence": [], "Climatology": []}
    for h in HORIZONS:
        best = None
        for C, w in GRID:
            r = run_oof(df, h, C, w, linear, cfg)
            m = r["m"]
            issue = df.loc[m, "month"].to_numpy()
            bias = tune_bias_by_season(r["p"][m], r["y"][m], issue) if h == 3 else tune_bias(r["p"][m], r["y"][m])
            oof_ba = ba(r["y"][m], decide(r["p"][m], bias, issue))
            gap = r["train_ba"] - oof_ba
            rows.append(dict(h=h, C=C, w=w, oof_ba=oof_ba, train_ba=r["train_ba"], gap=gap, **bias_columns(bias)))
            log.info("h%d C=%s w=%s OOF BA %.3f gap %.3f", h, C, w, oof_ba, gap)
            if gap <= GAP_LIMIT and (best is None or oof_ba > best[0]):
                best = (oof_ba, C, w, bias, r)
        if best is None:      # không cấu hình nào đạt: dừng, không nới ngưỡng
            raise SystemExit(f"h{h}: không cấu hình nào có train - CV <= {GAP_LIMIT}; xem cv_summary.csv")
        oof_ba, C, w, bias, r = best
        m = r["m"]
        d, y, ys = df[m], r["y"][m], r["y_spei"][m]
        pred, pers = decide(r["p"][m], bias, d["month"].to_numpy()), d["spei3"].to_numpy()
        q10, q90 = intervals(ys, r["spei"][m], target_month(d["date"], h))
        s = scores(ys, pred, r["p"][m], r["clim"][m], r["spei"][m], q10, q90, pers)
        dates = d["date"].to_numpy()
        s["ci95"] = bootstrap_ci(dates, y, pred)
        s["ci95_vs_persistence"] = bootstrap_ci(dates, y, pred, classes(pers))
        val = d["split"].to_numpy() == "val"
        s["val_ba"], s["persistence_ba"] = ba(y[val], pred[val]), ba(y, classes(pers))
        s["val_persistence_ba"], s["climatology_ba"] = ba(y[val], classes(pers)[val]), ba(y, r["clim"][m].argmax(1))
        selected[str(h)] = dict(C=C, w=w, seasonal=h == 3, bias=bias if isinstance(bias, dict) else list(bias), oof=s)
        by_h[h] = s
        base["Persistence"].append(s["persistence_ba"]); base["Climatology"].append(s["climatology_ba"])
        pd.DataFrame(dict(date=d["date"], station=d["station"], month=d["month"], coastal=d["coastal"], y=ys, spei3=pers,
                          fold=r["fold"][m], split=d["split"], spei_pred=r["spei"][m], q10=q10, q90=q90, cls=pred,
                          **{f"raw{i}": r["raw"][m, i] for i in range(3)}, **{f"p{i}": r["p"][m, i] for i in range(3)})
                     ).to_csv(out / f"oof_h{h}.csv", index=False)
    pd.DataFrame(rows).to_csv(out / "cv_summary.csv", index=False)
    (out / "cv_selected.json").write_text(json.dumps(selected, indent=1))
    (out / "metrics_cv.json").write_text(json.dumps(ui_metrics("CV 2010–2021 (out-of-fold)", by_h, base), ensure_ascii=False,
        indent=1))
    print(pd.DataFrame([{"h": h, **{k: s[k] for k in ("ba", "val_ba", "persistence_ba", "pod", "far", "rpss", "bss", "skill_rmse",
        "coverage")}}
                        for h, s in by_h.items()]).round(3).to_string(index=False))


if __name__ == "__main__":
    main()
