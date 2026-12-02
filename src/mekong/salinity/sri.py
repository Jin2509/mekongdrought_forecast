"""Chỉ số rủi ro mặn SRI, cùng công thức với website_ui/src/lib/domain/sri.ts.

Lưu lượng và gió lấy ở tháng phát hành (đã biết), SPEI-3 là dự báo tại tháng đích, triều tính thiên văn tại tháng đích.
Chạy kiểm tra định tính:  python -m mekong.salinity.sri --check
"""
import argparse
import json

import numpy as np
import pandas as pd

from mekong.config import get_path, load_config
from mekong.features.external import tide_proxy
from mekong.forecasting.common import HORIZONS, load_full

WEIGHTS = dict(flow=0.4, drought=0.3, wind=0.2, tide=0.1)
COLS = ["station", "h", "target", "sri", "flow", "drought", "wind", "tide", "factor", "dry", "level"]
EVENT_STATIONS, EVENT_YEARS = ["BT", "TV", "ST", "BL", "CM"], (2016, 2020)


class SriContext:
    """Trung bình, độ lệch chuẩn trên train và dữ liệu tháng phát hành, chỉ tính một lần."""

    def __init__(self, full):
        train = full[full["split"] == "train"]
        keys = [train["station"], train["date"].dt.month]
        self.wind = train.groupby(keys)["easterly_wind"].agg(["mean", "std"])
        self.tide = train.groupby(keys)["tide_amp_max"].agg(["mean", "std"])
        self.issue = full.set_index(["station", "date"])[["q_TC_anom", "easterly_wind", "coastal"]]
        span = pd.date_range(full["date"].min(), full["date"].max() + pd.DateOffset(months=4), freq="MS")
        self.tide_amp = tide_proxy(span)["tide_amp_max"]

    def z(self, table, station, month, value):
        idx = pd.MultiIndex.from_arrays([station, month])
        ref = table.reindex(idx)
        return (np.asarray(value, float) - ref["mean"].to_numpy()) / ref["std"].to_numpy()


def compute(fc, ctx, thresholds=None):
    """fc cần cột station, issued (YYYY-MM), h, q50."""
    issued = pd.to_datetime(fc["issued"] + "-01")
    target = pd.DatetimeIndex([d + pd.DateOffset(months=int(h)) for d, h in zip(issued, fc["h"])])
    row = ctx.issue.reindex(pd.MultiIndex.from_arrays([fc["station"], issued]))
    station, tm = fc["station"].to_numpy(), target.month.to_numpy()
    factor = np.where(row["coastal"].to_numpy() == 1, 1.0, 0.5)
    dry = ~np.isin(tm, [6, 7, 8, 9, 10, 11])
    k = factor * dry
    wind = ctx.z(ctx.wind, station, issued.dt.month.to_numpy(), row["easterly_wind"])
    tide = ctx.z(ctx.tide, station, tm, ctx.tide_amp.reindex(target).to_numpy())
    out = pd.DataFrame(dict(station=station, h=fc["h"].to_numpy(), target=target.strftime("%Y-%m"), factor=factor, dry=dry,
                            flow=k * WEIGHTS["flow"] * -row["q_TC_anom"].to_numpy(),
                                drought=k * WEIGHTS["drought"] * -fc["q50"].to_numpy(),
                            wind=k * WEIGHTS["wind"] * wind, tide=k * WEIGHTS["tide"] * tide))
    out["sri"] = out[["flow", "drought", "wind", "tide"]].sum(axis=1)
    out["level"] = "low"
    if thresholds:
        out.loc[out["dry"] & (out["sri"] >= thresholds["p60"]), "level"] = "medium"
        out.loc[out["dry"] & (out["sri"] > thresholds["p85"]), "level"] = "high"
    return out[COLS]


def oof_as_fc(oof, h):
    return pd.DataFrame(dict(station=oof["station"], issued=pd.to_datetime(oof["date"]).dt.strftime("%Y-%m"), h=h,
        q50=oof["spei_pred"]))


def fit_thresholds(oof_frames, ctx):
    """p60, p85 của SRI mùa khô trên dự báo out-of-fold, không dùng test."""
    all_sri = pd.concat([compute(oof_as_fc(o, h), ctx) for h, o in oof_frames.items()])
    v = all_sri.loc[all_sri["dry"], "sri"].dropna()
    return dict(p60=float(v.quantile(0.6)), p85=float(v.quantile(0.85)), n=int(len(v)))


def event_check(oof_h1, ctx, thresholds):
    """Tỉ lệ ô mức Cao: tháng 2-4 của 2016 và 2020, 5 tỉnh ven biển, tầm h1."""
    sri = compute(oof_as_fc(oof_h1, 1), ctx, thresholds)
    year, mo = sri["target"].str[:4].astype(int), sri["target"].str[5:].astype(int)
    out = {}
    for y in EVENT_YEARS:
        s = sri[(year == y) & mo.between(2, 4) & sri["station"].isin(EVENT_STATIONS)]
        out[str(y)] = dict(n=int(len(s)), high_share=float((s["level"] == "high").mean()))
    return out


def yearly_check(oof_h1, ctx, thresholds):
    """Tỉ lệ ô mức Cao tháng 2-4 của mọi năm có dự báo out-of-fold, cùng 5 tỉnh ven biển, tầm h1.

    Chỉ số tốt phải báo Cao ở năm mặn lịch sử và ít báo Cao ở năm thường; event_check chỉ kiểm tra vế đầu.
    """
    sri = compute(oof_as_fc(oof_h1, 1), ctx, thresholds)
    year, mo = sri["target"].str[:4].astype(int), sri["target"].str[5:].astype(int)
    s = sri[mo.between(2, 4) & sri["station"].isin(EVENT_STATIONS)].assign(year=year)
    return [dict(year=int(y), n=int(len(g)), high_share=float((g["level"] == "high").mean()), is_event=int(y) in EVENT_YEARS)
            for y, g in s.groupby("year")]


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", required=True)
    ap.parse_args(argv)
    cfg = load_config()
    reports, ctx = get_path(cfg, "reports"), SriContext(load_full(cfg))
    frames = {h: pd.read_csv(reports / f"oof_h{h}.csv", parse_dates=["date"]) for h in HORIZONS}
    th = fit_thresholds(frames, ctx)
    result = dict(thresholds=th, events=event_check(frames[1], ctx, th), years=yearly_check(frames[1], ctx, th))
    (reports / "sri_check.json").write_text(json.dumps(result, indent=1))
    print(json.dumps(result, indent=1))


if __name__ == "__main__":
    main()
