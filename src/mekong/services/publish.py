"""Kiểm tra rồi công bố kết quả một tháng. LATEST chỉ đổi khi mọi kiểm tra đạt."""
import json
import os
import shutil
from pathlib import Path

import numpy as np
import pandas as pd

from mekong.config import get_path

HISTORY_VARS = ["spei1", "spei3", "spei6", "spei12", "precip_sum", "et0_sum", "D", "sm_0_7", "tmax_mean", "easterly_wind",
                "tide_amp_max", "q_TC_anom", "q_KR_anom", "oni_lag2", "dmi_lag1"]


def validate(tmp, stations):
    tmp, n = Path(tmp), len(stations) * 3
    fc, sri = pd.read_csv(tmp / "forecast.csv"), pd.read_csv(tmp / "salinity_risk.csv")
    problems = []
    if len(fc) != n or set(fc["station"]) != set(stations):
        problems.append(f"forecast.csv có {len(fc)} dòng, cần {n}")
    if fc.isna().any().any():
        problems.append("forecast.csv có NaN")
    if not np.allclose(fc[["p_drought", "p_normal", "p_wet"]].sum(axis=1), 1.0, atol=1e-3):
        problems.append("xác suất không có tổng bằng 1")
    if len(sri) != n or sri["sri"].isna().any():
        problems.append("salinity_risk.csv không đủ hoặc có NaN")
    rec = json.loads((tmp / "recommendations.json").read_text(encoding="utf-8"))
    if set(rec) != set(stations):
        problems.append("recommendations.json thiếu trạm")
    return problems


def latest(serving):
    f = Path(serving) / "LATEST"
    return f.read_text().strip() if f.exists() else None


def publish(tmp, month, serving, stations, move_latest=True):
    serving, target = Path(serving), Path(serving) / month
    problems = validate(tmp, stations)
    if problems:
        raise SystemExit(f"Không công bố {month}: {problems}")
    if target.exists():
        shutil.rmtree(target)
    os.replace(tmp, target)
    if move_latest and (latest(serving) is None or month >= latest(serving)):
        pointer = serving / ".LATEST.tmp"
        pointer.write_text(month)
        os.replace(pointer, serving / "LATEST")          # đổi nguyên tử


def write_shared(cfg, full):
    shared, reports = get_path(cfg, "serving", mkdir=True) / "shared", get_path(cfg, "reports")
    shared.mkdir(exist_ok=True)
    h = full[["date", "station"] + HISTORY_VARS].copy()
    h["date"] = h["date"].dt.strftime("%Y-%m")
    h.to_csv(shared / "history.csv", index=False)
    source = next((reports / f for f in ("metrics_test.json", "metrics_cv.json") if (reports / f).exists()), None)
    if source:
        shutil.copy(source, shared / "metrics.json")
