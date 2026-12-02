"""Dự báo một tháng phát hành. Đọc dataset_monthly_full vì dòng mới nhất chưa có nhãn.

Hàm được services.monthly gọi. --baseline chỉ dùng để nối thông hệ thống khi chưa có models/v1.
"""
import json

import joblib
import numpy as np
import pandas as pd
from scipy.stats import norm

from mekong.config import get_path
from mekong.forecasting import frozen
from mekong.forecasting.common import HORIZONS, is_dry, target_month
from mekong.forecasting.models import apply_policy, decide

FC_COLS = ["issued", "station", "h", "target", "q10", "q50", "q90", "p_drought", "p_normal", "p_wet", "cls"]
LABELS = {"spei3": "SPEI-3 hiện tại", "spei1": "SPEI-1 hiện tại", "spei6": "SPEI-6 hiện tại", "D": "Cân bằng nước",
          "et0_sum": "Bốc thoát hơi", "sm_0_7": "Ẩm đất mặt", "sm_28_100": "Ẩm đất sâu", "q_TC_anom": "Lưu lượng Tân Châu",
          "oni_lag2": "ENSO (ONI trễ 2 tháng)", "oni_lag3": "ENSO (ONI trễ 3 tháng)", "dmi_lag1": "IOD (DMI trễ 1 tháng)",
          "month_sin": "Mùa (sin)", "month_cos": "Mùa (cos)", "easterly_wind": "Gió chướng", "rh_mean": "Độ ẩm không khí",
          "spei12": "SPEI-12 hiện tại", "dry_spell_max": "Đợt khô dài nhất", "tmax_mean": "Nhiệt độ cao nhất",
          "tmin_mean": "Nhiệt độ thấp nhất", "hot_days": "Số ngày nắng nóng", "wind_mean": "Tốc độ gió",
          "coastal": "Trạm ven biển", "q_TC_min": "Lưu lượng Tân Châu thấp nhất", "tide_amp_max": "Đỉnh triều cường",
          "tide_amp_mean": "Biên độ triều trung bình", "dry_season": "Mùa khô"}


def label(feature):
    if feature in LABELS:
        return LABELS[feature]
    base, _, lag = feature.rpartition("_lag")
    return f"{LABELS.get(base, base)} (trễ {lag} tháng)" if base else feature


def ym(dates):
    return pd.to_datetime(dates).dt.strftime("%Y-%m")


def load_bundle(cfg, version="v1"):
    model_dir = get_path(cfg, "models") / version
    bad = frozen.check(model_dir)
    if bad:
        raise SystemExit(f"models/{version} sai mã băm: {bad}")
    meta = json.loads((model_dir / "metadata.json").read_text())
    q = pd.read_csv(model_dir / "oof_residuals.csv").set_index(["h", "dry"])
    return dict(meta=meta, q=q, drought={h: joblib.load(model_dir / f"drought_h{h}.joblib") for h in HORIZONS},
                spei={h: joblib.load(model_dir / f"spei_h{h}.joblib") for h in HORIZONS})


def require_features(rows, columns):
    miss = rows[columns].isna().any()
    if miss.any():
        raise SystemExit(f"Thiếu đặc trưng tháng phát hành: {list(miss[miss].index)}")


def frame(rows, h, q10, q50, q90, p, cls):
    target = rows["date"] + pd.DateOffset(months=h)
    return pd.DataFrame(dict(issued=ym(rows["date"]).values, station=rows["station"].values, h=h, target=ym(target).values,
                             q10=q10, q50=q50, q90=q90, p_drought=p[:, 0], p_normal=p[:, 1], p_wet=p[:, 2], cls=cls))[FC_COLS]


def forecast_rows(rows, bundle):
    meta = bundle["meta"]
    require_features(rows, meta["linear"])
    out = []
    for h in HORIZONS:
        d, tm = bundle["drought"][h], target_month(rows["date"], h)
        p = apply_policy(d["platt"].predict_proba(d["clf"].predict_proba(rows)), d["clim"][tm], rows["month"].to_numpy(), h)
        q50 = bundle["spei"][h]["reg"].predict(rows)
        dry = is_dry(tm).astype(int)
        q10 = q50 + bundle["q"].loc[[(h, x) for x in dry], "q10"].to_numpy()
        q90 = q50 + bundle["q"].loc[[(h, x) for x in dry], "q90"].to_numpy()
        out.append(frame(rows, h, q10, q50, q90, p, decide(p, d["bias"], rows["month"].to_numpy())))
    return pd.concat(out, ignore_index=True)


def baseline_rows(rows, train):
    """Persistence: q50 = SPEI-3 hiện tại; xác suất từ phân phối chuẩn với sai số trên train."""
    require_features(rows, ["spei3"])
    out = []
    for h in HORIZONS:
        sd = float((train[f"target_spei3_h{h}"] - train["spei3"]).std())
        mu = rows["spei3"].to_numpy()
        pd_, pw = norm.cdf((-1 - mu) / sd), 1 - norm.cdf((1 - mu) / sd)
        p = np.column_stack([pd_, 1 - pd_ - pw, pw])
        out.append(frame(rows, h, mu - 1.2816 * sd, mu, mu + 1.2816 * sd, p, p.argmax(1)))
    return pd.concat(out, ignore_index=True)


def explain_rows(rows, bundle, top=10):
    """Đóng góp từng đặc trưng theo phần Ridge của đầu SPEI."""
    linear, out = bundle["meta"]["linear"], []
    for h in HORIZONS:
        base, contrib = bundle["spei"][h]["reg"].contributions(rows)
        for i, station in enumerate(rows["station"]):
            pred = base + contrib[i].sum()
            for j in np.argsort(-np.abs(contrib[i]))[:top]:
                out.append(dict(station=station, h=h, feature=linear[j], label=label(linear[j]),
                                raw=float(rows.iloc[i][linear[j]]), shap=float(contrib[i, j]), base=base, prediction=float(pred)))
    return pd.DataFrame(out, columns=["station", "h", "feature", "label", "raw", "shap", "base", "prediction"])
