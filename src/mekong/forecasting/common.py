"""Phần dùng chung của dự báo hạn: nạp dữ liệu, tập cột, lớp, fold thời gian."""
import numpy as np
import pandas as pd

from mekong.config import get_path

CLASS_NAMES = ["drought", "normal", "wet"]   # mã lớp 0, 1, 2
HORIZONS = (1, 2, 3)
ID_COLS = {"date", "station", "split", "province", "province_2025", "lat", "lon", "month", "et0_hg_sum", "oni", "dmi"}


def classes(y):
    """SPEI -> lớp: Hạn <= -1 < Bình thường < 1 <= Ẩm."""
    y = np.asarray(y)
    return np.where(y <= -1, 0, np.where(y >= 1, 2, 1))


def load_ml(cfg, include_test=False):
    """Bảng học. Mặc định chặn tập test: chỉ finalize mới được truyền include_test=True."""
    df = pd.read_csv(get_path(cfg, "processed") / "dataset_monthly_ml.csv", parse_dates=["date"])
    keep = ["train", "val"] + (["test"] if include_test else [])
    return df[df["split"].isin(keep)].sort_values(["date", "station"]).reset_index(drop=True)


def load_full(cfg):
    return pd.read_csv(get_path(cfg, "processed") / "dataset_monthly_full.csv", parse_dates=["date"])


def feature_sets(df, cfg):
    """Các cột đầu vào: bỏ định danh, nhãn và các biến cộng tuyến trong forecasting.linear_drop."""
    all_cols = [c for c in df.columns if c not in ID_COLS and not c.startswith("target_")]
    drop = cfg["forecasting"]["linear_drop"]
    return [c for c in all_cols if not any(c == x or c.startswith(f"{x}_lag") for x in drop)]


def target_month(dates, h):
    return (pd.to_datetime(dates) + pd.DateOffset(months=h)).dt.month.to_numpy()


def is_dry(month):
    return np.isin(month, [12, 1, 2, 3, 4, 5])


def folds(df, cfg):
    """Rolling-origin: 9 năm trong cv_test_years, fold 10 là tập val. Có khoảng đệm theo tầm dự báo."""
    gap = cfg["forecasting"]["cv_gap_months"]
    for y in cfg["forecasting"]["cv_test_years"]:
        cut = pd.Timestamp(y, 1, 1) - pd.DateOffset(months=gap)
        yield str(y), df.index[df["date"] < cut], df.index[df["date"].dt.year == y]
    yield "val", df.index[df["split"] == "train"], df.index[df["split"] == "val"]


def climatology(train, h):
    """Tần suất 3 lớp theo tháng đích, chỉ tính trên dữ liệu học. Trả mảng 13 x 3 (chỉ số là tháng)."""
    y, m = classes(train[f"target_spei3_h{h}"]), target_month(train["date"], h)
    return np.array([np.bincount(y[m == k], minlength=3) / max((m == k).sum(), 1) for k in range(13)])
