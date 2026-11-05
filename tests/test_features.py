from datetime import date

import numpy as np
import pandas as pd

from mekong.config import effective_end, end_year, load_config
from mekong.features.aggregate import longest_dry_spell, monthly_station
from mekong.features.build import assign_split
from mekong.features.spei import glo_cdf, glo_lmoments, spei
from mekong.ingestion.open_meteo import _read_blocks


def test_config_keys():
    cfg = load_config()
    assert {"calib_start", "calib_end", "ml_start", "end"} <= set(cfg["period"])
    assert len(cfg["stations"]) == 13
    assert all(v.isidentifier() for v in cfg["api"]["daily_vars"])
    assert {"spei_scales", "horizons", "lags", "lag_vars"} <= set(cfg["features"])


def test_spei_standard_normal_on_synthetic():
    rng = np.random.default_rng(0)
    idx = pd.date_range("1991-01-01", "2020-12-01", freq="MS")
    # D có chu kỳ mùa + nhiễu lệch (gamma) giống chuỗi mưa - ET0
    d = pd.Series(80 * np.sin(2 * np.pi * idx.month / 12) + rng.gamma(2, 30, len(idx)) - 60, index=idx)
    s = spei(d, 3, np.ones(len(idx), bool)).dropna()
    assert abs(s.mean()) < 0.1
    assert abs(s.std() - 1) < 0.1
    assert 0.10 < (s <= -1).mean() < 0.22


def test_glo_cdf_monotonic_and_bounded():
    x = np.random.default_rng(1).normal(0, 1, 200) ** 3   # lệch mạnh
    xi, alpha, k = glo_lmoments(x)
    grid = np.linspace(x.min() - 5, x.max() + 5, 500)
    f = glo_cdf(grid, xi, alpha, k)
    assert np.all((f >= 0) & (f <= 1))
    assert np.all(np.diff(f) >= -1e-12)


def test_longest_dry_spell():
    assert longest_dry_spell(pd.Series([0, 0, 5, 0, 0, 0, 2])) == 3
    assert longest_dry_spell(pd.Series([5, 5])) == 0


def _daily(dates):
    n = len(dates)
    return pd.DataFrame({
        "date": dates, "precipitation_sum": 2.0, "et0_fao_evapotranspiration": 4.0,
        "temperature_2m_max": 32.0, "temperature_2m_min": 24.0, "relative_humidity_2m_mean": 80.0,
        "wind_speed_10m_mean": 10.0, "wind_direction_10m_dominant": np.full(n, 90.0),
        "soil_moisture_0_to_7cm_mean": 0.4, "soil_moisture_7_to_28cm_mean": 0.4,
        "soil_moisture_28_to_100cm_mean": 0.4})


def test_monthly_station_keeps_months_contiguous():
    days = pd.date_range("2000-01-01", "2000-05-20", freq="D")
    days = days[(days < "2000-03-10") | (days > "2000-03-12")]   # tháng 3 thiếu 3 ngày
    m = monthly_station(_daily(days))
    # tháng 3 thiếu ngày -> NaN nhưng vẫn giữ dòng; tháng 5 dở dang ở cuối -> bỏ
    assert list(m.index) == list(pd.date_range("2000-01-01", "2000-04-01", freq="MS"))
    assert m.loc["2000-03-01", ["precip_sum", "D"]].isna().all()
    assert m.loc["2000-04-01", "D"] == 30 * (2.0 - 4.0)


def test_read_blocks_prefers_later_block(tmp_path):
    a, b = tmp_path / "X_daily_era5_2026_2026.csv", tmp_path / "X_daily_era5_2026_2027.csv"
    pd.DataFrame({"date": ["2026-01-01"], "v": [1.0]}).to_csv(a, index=False)
    pd.DataFrame({"date": ["2026-01-01", "2027-01-01"], "v": [2.0, 3.0]}).to_csv(b, index=False)
    df = _read_blocks(sorted([b, a]))
    assert df["v"].tolist() == [2.0, 3.0]


def test_split_gap_covers_label_horizon():
    cfg = load_config()
    dates = pd.Series(pd.date_range("2018-08-01", "2019-02-01", freq="MS"))
    split = assign_split(dates, cfg).tolist()
    assert split == ["train", "train", "gap", "gap", "gap", "val", "val"]


def test_end_year_auto_follows_today():
    cfg = {"period": {"end": "auto", "end_lag_days": 7}}
    assert end_year(cfg, date(2026, 11, 10)) == 2026
    assert effective_end(cfg, date(2026, 11, 10)) == date(2026, 11, 3)
    assert effective_end(cfg, date(2027, 1, 3)) == date(2026, 12, 27)   # đầu năm: vẫn lấy hết năm trước


def test_end_year_fixed_caps_at_year_end():
    cfg = {"period": {"end": 2025, "end_lag_days": 7}}
    assert end_year(cfg) == 2025
    assert effective_end(cfg, date(2026, 11, 10)) == date(2025, 12, 31)
