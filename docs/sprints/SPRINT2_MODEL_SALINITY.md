---
title: "SPRINT 2: Mô hình dự báo hạn, test một lần, đóng băng và chỉ số rủi ro mặn"
subtitle: "03/11/2026 – 09/11/2026 · Nhánh week4-model · Khối 7–8 của FLOW_DU_AN.md · bản có code, cập nhật 29/10/2026"
---

# 0. Vị trí và cách đọc

| Sprint | Ngày | Khối FLOW | Trạng thái |
|--------|------|-----------|-----------|
| 1 | 27/10 – 02/11 | 1–6 | Điều kiện vào sprint này |
| **2** (file này) | 03/11 – 09/11 | 7 (mô hình h1–h3), 8 (SRI mặn) | |
| 3 | 10/11 – 16/11 | 9–10, dự báo live, API | |
| 4 | 17/11 – 23/11 | 11–15 | |

**Điều kiện bắt đầu:** `model_input_h{1,2,3}.csv`, `oof_baseline_h*.csv`, `week3_baselines.csv`, `docs/PREREGISTRATION.md`, tag `prereg-v1`.

Mọi code trong file này đã chạy trên bản sao cách ly. **Riêng `select.py --run-test` KHÔNG được chạy trên tập test thật** (kể cả trên bản sao): mình chỉ kiểm đường đi của code bằng một bản dữ liệu giả lập (xem 2.4). Như vậy tập test vẫn "chưa ai nhìn", đúng tinh thần FLOW 3.4.

# 1. Đối chiếu với FLOW_DU_AN.md

| Yêu cầu FLOW | Hiện thực ở | Thay đổi so với sprint cũ |
|---|---|---|
| 3.3: h1 Logistic C≈0,01 balanced + ensemble HGB nông; h2 Ridge + HGB hồi quy, ngưỡng lớp tối ưu trên OOF; h3 Logistic + chỉnh bias lớp | `models.py`: 3 ứng viên `logit`, `logit_hgb`, `ridge_hgb`; `tune_bias` | Sprint cũ dùng Ridge/RF/**XGBoost** + RandomizedSearch với RF `max_depth` tới 12, `min_samples_leaf` 5 → **vi phạm** giới hạn FLOW. Đã thay bằng đúng ứng viên FLOW |
| 3.3: `max_depth ≤ 6`, `min_samples_leaf ≥ 30`, `C ≤ 0.1`; loại cấu hình train − CV > 0,15 | `assert` trong `models.py`; `GAP_LIMIT` trong `train.py` | Mới |
| 3.3: mỗi mô hình xuất xác suất 3 lớp, lớp, SPEI dự báo, q10–q90 | Đầu phân loại → xác suất/lớp; đầu hồi quy Ridge+HGB → SPEI, q10–q90 (phân phối sai số OOF) | Xem 2.0: cách giữ "cùng một câu chuyện" |
| 3.4 bước 1: chọn theo **trung bình OOF 10 fold**, không theo val | `train.choose` | Sprint cũ chọn theo RMSE OOF 12 năm |
| 4.2: RPSS > 0 ở cả 3 horizon | **Mới:** `calibrate.py` (Platt đa lớp, bỏ fold) cho xác suất hiển thị | Không có hiệu chỉnh thì RPSS h3 OOF = −0,032 (mục 2.2b) |
| 3.4 bước 3: fit lại trên **train + val**, chạy test một lần, `week4_test_results.json`, `TEST_RUN.lock` | `select.py --run-test` | Sprint cũ fit lại mô hình **vận hành** đến 2025-09 (gồm cả test). FLOW không có bước này → **bỏ**: mô hình đóng băng chính là mô hình đã chấm test (giúp tầng 4 so được với tầng 3) |
| 3.4 bước 4: `FROZEN.sha256`, tag `model-v1` | `frozen.py --write/--check` | Có kiểm tra tự động trong `predict`, API, job tháng |
| 4.2: BA, recall Hạn, RPSS, skill RMSE vs Persistence, độ phủ q10–q90, precision | `select.evaluate_test`, `select.criteria` (E1a–E1g) | Sprint cũ dùng damped persistence cho skill h2 → theo FLOW dùng Persistence |
| 5.2: CI bootstrap theo tháng, hiệu số theo cặp với **từng** baseline, theo mùa/vùng/trạm, ma trận nhầm lẫn, cờ overfit | `evaluate_test` | Như cũ, đủ code |
| 6: công thức SRI, hệ số vùng, SRI = 0 mùa mưa, ngưỡng p60/p85 trên SPEI dự báo OOF | `salinity/sri.py` | Như cũ, đủ code; z triều lấy ở tháng đích |
| 6: phủ 13 tỉnh × mọi tháng từ 2019 × h1–h3 | `select.py` dự báo thêm 3 tháng đệm 2021-10 → 12 | Sprint cũ bị hở 3 tháng này |
| 6: định tính 2016/2020 ≥ 80% ô Cao; 2024–2026 độc lập; ROC-AUC ≥ 0,75 khi ≥ 150 nhãn | `sri.check_c4`, `salinity/labels.py` | Như cũ, đủ code |

# 2. Ý tưởng cốt lõi

## 2.0. Hai "đầu" cho mỗi horizon và vì sao vẫn nhất quán

FLOW 3.3 cho h1/h3 là **bộ phân loại** (Logistic), cho h2 là **hồi quy** (Ridge + HGB). Nhưng UI cần cả lớp/xác suất (bản đồ) lẫn SPEI + q10–q90 (đồ thị). Cách làm:

1. **Đầu hồi quy** `ridge_hgb` luôn được fit ở mọi horizon. Nó cho `spei_pred`, `q10`, `q90` và SHAP.
2. **Đầu phân loại** là ứng viên thắng CV. Nếu ứng viên thắng chính là `ridge_hgb` (h2), xác suất suy từ phân phối sai số OOF nên lớp và SPEI **trùng câu chuyện theo định nghĩa**.
3. Nếu ứng viên thắng là bộ phân loại (h1, h3), `select.py` đo thêm `cls_vs_spei_agreement` = tỉ lệ dòng mà lớp dự báo trùng lớp suy từ `spei_pred`. UI tô bản đồ theo **lớp** (đã áp bias), còn đồ thị hiện SPEI; báo cáo ghi rõ tỉ lệ khớp.

> **Điểm cần bạn quyết:** nếu muốn tuyệt đối một mô hình (như sprint cũ), đặt `GRID` chỉ còn `ridge_hgb`. Kết quả CV 29/10 (mục 3.2) cho thấy ở h1 `ridge_hgb` kém `logit_hgb` không đáng kể (0,757 so với 0,764) và có RPSS cao hơn, nên đổi sang một mô hình gần như không mất điểm.

## 2.1. Từ SPEI dự báo đến xác suất (đầu hồi quy)

1. Mô hình dự đoán SPEI-3 tương lai `ŷ`.
2. Lấy **sai số OOF** `r = y − ŷ` của các fold **khác** (không dùng sai số của chính fold đang dự báo), tách theo **mùa của tháng đích** (khô 12–5 / mưa 6–11).
3. Mẫu giá trị có thể xảy ra `s_i = ŷ + r_i`. `P(Hạn)` = tỉ lệ `s_i ≤ −1`; `P(Ẩm)` = tỉ lệ `s_i ≥ 1`; còn lại là `P(BT)`.
4. `q10 = ŷ + phân vị 10% của r`, `q90 = ŷ + phân vị 90%`. Không sắp xếp lại; `q10 ≤ ŷ ≤ q90` gần như luôn đúng vì sai số có trung vị ≈ 0.

## 2.2. Chỉnh bias lớp (thay cho ngưỡng τ)

Lớp = `argmax(log p + b)`, `b = (b_Hạn, 0, b_Ẩm)`. Quét `b` trên lưới [−2; 2] bước 0,1 trên OOF; chọn `b` cho **BA lớn nhất trong các b có recall Hạn OOF ≥ 0,60** (E1b); hòa thì chọn `b` gần 0. Đây là dạng tổng quát của "ngưỡng τ" và của "ngưỡng lớp tối ưu" trong FLOW 3.3. `b = (0, 0)` nằm trong lưới nên argmax thường luôn được xét.

# 3. Triển khai chi tiết

## 2.1. Ứng viên mô hình (Thứ Ba 03/11)

**Mục tiêu:** cố định không gian tìm kiếm trước khi nhìn kết quả.

| Ứng viên | Cấu hình | Lưới |
|---|---|---|
| `logit` | Logistic balanced, bộ linear 73 cột | C ∈ {0,003; 0,01; 0,03; 0,1} |
| `logit_hgb` | Trung bình xác suất Logistic (C=0,01) + HGBClassifier balanced (bộ tree 91 cột), lr 0,05, 200 vòng, L2 = 1 | max_depth ∈ {2,3,4} × min_samples_leaf ∈ {30,50,80} |
| `ridge_hgb` | Trung bình SPEI của Ridge + HGBRegressor | α ∈ {3; 30} × max_depth ∈ {2,3} × leaf ∈ {30,80} |

**File mới `src/mekong/forecasting/models.py`:**

```python
"""Ứng viên mô hình hạn theo FLOW 3.3 và các phép quy đổi dùng chung.

Ứng viên (đầu phân loại -> xác suất 3 lớp):
  logit      Logistic, class_weight="balanced", C ≤ 0.1                          (h1, h3 trong FLOW)
  logit_hgb  trung bình xác suất Logistic + HistGradientBoosting nông          (h1 trong FLOW)
  ridge_hgb  trung bình SPEI của Ridge + HGB hồi quy; xác suất = phân phối sai số OOF   (h2 trong FLOW)
Đầu hồi quy `ridge_hgb` luôn được fit kèm để cho SPEI dự báo, q10–q90 và SHAP ở mọi horizon.
Giới hạn chống overfit (FLOW 3.3): max_depth ≤ 6, min_samples_leaf ≥ 30, C ≤ 0.1.
"""
import itertools

import numpy as np
from sklearn.base import BaseEstimator, ClassifierMixin, RegressorMixin, clone
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import balanced_accuracy_score, recall_score
from sklearn.pipeline import Pipeline

from mekong.forecasting.preprocess import build_preprocessor

DRY_SEASON = [12, 1, 2, 3, 4, 5]
SIMPLICITY = {"logit": 0, "logit_hgb": 1, "ridge_hgb": 2}   # hòa điểm (< 0,01) thì chọn đơn giản hơn

GRID = {
    "logit": [{"C": c} for c in (0.003, 0.01, 0.03, 0.1)],
    "logit_hgb": [{"C": 0.01, "max_depth": d, "min_samples_leaf": leaf}
                  for d, leaf in itertools.product((2, 3, 4), (30, 50, 80))],
    "ridge_hgb": [{"alpha": a, "max_depth": d, "min_samples_leaf": leaf}
                  for a, d, leaf in itertools.product((3.0, 30.0), (2, 3), (30, 80))],
}


def _hgb_params(p, seed):
    assert p["max_depth"] <= 6 and p["min_samples_leaf"] >= 30, "vượt giới hạn chống overfit"
    return dict(max_depth=p["max_depth"], min_samples_leaf=p["min_samples_leaf"], learning_rate=0.05,
                max_iter=200, l2_regularization=1.0, early_stopping=False, random_state=seed)


class SoftVote(BaseEstimator, ClassifierMixin):
    """Trung bình xác suất của nhiều pipeline phân loại."""

    def __init__(self, estimators):
        self.estimators = estimators

    def fit(self, X, y):
        self.fitted_ = [clone(e).fit(X, y) for e in self.estimators]
        self.classes_ = self.fitted_[0].classes_
        return self

    def predict_proba(self, X):
        return np.mean([e.predict_proba(X) for e in self.fitted_], axis=0)


class MeanRegressor(BaseEstimator, RegressorMixin):
    """Trung bình dự báo của nhiều pipeline hồi quy (ensemble Ridge + HGB)."""

    def __init__(self, estimators):
        self.estimators = estimators

    def fit(self, X, y):
        self.fitted_ = [clone(e).fit(X, y) for e in self.estimators]
        return self

    def predict(self, X):
        return np.mean([e.predict(X) for e in self.fitted_], axis=0)


def make_classifier(name, p, fc):
    assert p["C"] <= 0.1, "vượt giới hạn chống overfit"
    logit = Pipeline([("prep", build_preprocessor("linear", fc)),
                      ("model", LogisticRegression(C=p["C"], class_weight="balanced", max_iter=3000))])
    if name == "logit":
        return logit
    if name == "logit_hgb":
        hgb = Pipeline([("prep", build_preprocessor("tree", fc)),
                        ("model", HistGradientBoostingClassifier(class_weight="balanced",
                                                                 **_hgb_params(p, fc["random_state"])))])
        return SoftVote([logit, hgb])
    raise ValueError(name)


def make_regressor(p, fc):
    ridge = Pipeline([("prep", build_preprocessor("linear", fc)), ("model", Ridge(alpha=p["alpha"]))])
    hgb = Pipeline([("prep", build_preprocessor("tree", fc)),
                    ("model", HistGradientBoostingRegressor(**_hgb_params(p, fc["random_state"])))])
    return MeanRegressor([ridge, hgb])


def season_of_target(dates, h):
    """'dry' nếu THÁNG ĐÍCH (t + h) thuộc mùa khô 12–5, ngược lại 'wet'."""
    month = (dates.dt.month.to_numpy() - 1 + h) % 12 + 1
    return np.where(np.isin(month, DRY_SEASON), "dry", "wet")


def residual_probs(y_hat, seasons, residuals, thresholds):
    """Xác suất 3 lớp từ phân phối sai số thực nghiệm: mẫu s_i = ŷ + r_i.

    residuals: {"dry": array, "wet": array} lấy từ OOF (không chứa chính các dòng đang dự báo)."""
    lo, hi = thresholds
    out = np.empty((len(y_hat), 3))
    for s in ("dry", "wet"):
        m = seasons == s
        if not m.any():
            continue
        samples = y_hat[m, None] + np.asarray(residuals[s])[None, :]
        p0, p2 = (samples <= lo).mean(axis=1), (samples >= hi).mean(axis=1)
        out[m] = np.column_stack([p0, 1 - p0 - p2, p2])
    return out


def residual_quantiles(y_hat, seasons, residuals, q=(0.1, 0.9)):
    lo, hi = np.empty(len(y_hat)), np.empty(len(y_hat))
    for s in ("dry", "wet"):
        m = seasons == s
        if m.any():
            a, b = np.quantile(residuals[s], q)
            lo[m], hi[m] = y_hat[m] + a, y_hat[m] + b
    return lo, hi


def decide(prob, bias):
    """Lớp = argmax(log p + b), b = (b_hạn, 0, b_ẩm). b = (0, 0) là argmax thường."""
    b = np.array([bias[0], 0.0, bias[1]])
    return np.argmax(np.log(np.clip(prob, 1e-9, 1)) + b, axis=1)


def tune_bias(y, prob, min_recall=0.60, grid=np.round(np.arange(-2.0, 2.01, 0.1), 2)):
    """Chọn b trên OOF: BA lớn nhất trong các b có recall Hạn ≥ min_recall; không b nào đạt -> BA lớn nhất.

    Đây là 'chỉnh bias lớp' / 'ngưỡng lớp tối ưu trên OOF' của FLOW 3.3 (tổng quát hóa ngưỡng τ).
    Hòa điểm thì chọn b gần 0 nhất."""
    y = np.asarray(y)
    best, best_key = (0.0, 0.0), None
    logp = np.log(np.clip(prob, 1e-9, 1))
    for b0 in grid:
        for b2 in grid:
            pred = np.argmax(logp + np.array([b0, 0.0, b2]), axis=1)
            rec = recall_score(y == 0, pred == 0, zero_division=0)
            key = (rec >= min_recall, balanced_accuracy_score(y, pred), -abs(b0) - abs(b2))
            if best_key is None or key > best_key:
                best, best_key = (float(b0), float(b2)), key
    return best, bool(best_key[0])
```

## 2.2. CV 10 fold, chọn mô hình, phân phối sai số (Thứ Ba – Thứ Năm 03–05/11)

**Thuật toán (`train.py`):**

1. Với mỗi h, nạp `model_input_h{h}.csv`, lấy train + val (`train_val`), dựng 10 fold (bước 1.4 Sprint 1).
2. Với mỗi ứng viên × cấu hình: fit trên phần học của từng fold, dự báo phần kiểm tra (OOF) **và** phần học (để đo train BA).
3. Ứng viên hồi quy: đổi `ŷ` thành xác suất bằng sai số OOF của các fold khác (2.1).
4. `tune_bias` trên OOF gộp 10 fold.
5. Tính: BA từng fold → `cv_ba_mean`, `cv_ba_std`, `val_ba` (fold 10), `train_ba`, `train_minus_cv`, recall Hạn OOF, RPSS so với Climatology xác suất (lấy từ `oof_baseline_h*.csv`, cùng fold).
6. **Cổng overfit:** loại cấu hình `train_minus_cv > 0,15`.
7. **Chọn** (FLOW 3.4 bước 1): cấu hình tốt nhất mỗi ứng viên theo `cv_ba_mean`; giữa các ứng viên lấy max, chênh < 0,01 thì lấy ứng viên đơn giản hơn (`logit` < `logit_hgb` < `ridge_hgb`).
8. **Đầu hồi quy:** cấu hình `ridge_hgb` có RMSE OOF thấp nhất.
9. Ghi `oof_h{h}.csv` (lớp/xác suất của mô hình chọn + `spei_pred`, `q10`, `q90` của đầu hồi quy), `residuals_h{h}.json`, `selection_h{h}.json`, bảng reliability.

**Bảng hiệu chỉnh `week4_reliability_h{h}.csv`:** chia P(Hạn) OOF thành 5 khoảng (0–0,1; 0,1–0,25; 0,25–0,5; 0,5–0,75; 0,75–1), so trung bình dự báo với tỉ lệ Hạn thật. Lệch lớn → bước 2.2b.

**File mới `src/mekong/forecasting/train.py`:**

```python
"""CV 10 fold cho các ứng viên FLOW 3.3, chỉnh bias lớp trên OOF, chọn mô hình theo trung bình 10 fold.

Chạy:  python -m mekong.forecasting.train [--horizon 1 2 3] [--quick]
       --quick: mỗi ứng viên chỉ thử cấu hình đầu tiên (bắt lỗi trong ~1 phút)
Đầu ra:
  reports/week4_cv_results.csv         mọi (horizon, ứng viên, cấu hình): BA 10 fold, BA val, train − CV, RPSS
  reports/week4_selection.csv          ứng viên được chọn cho mỗi horizon
  reports/week4_reliability_h{h}.csv   bảng hiệu chỉnh P(Hạn) trên OOF
  data/processed/oof_h{h}.csv          dự báo OOF của mô hình chọn + đầu hồi quy (dùng cho SRI, báo cáo)
  models/selection_h{h}.json           cấu hình chọn, bias, tham số đầu hồi quy
  models/residuals_h{h}.json           sai số OOF của đầu hồi quy theo mùa (cho xác suất và q10–q90)
KHÔNG dùng tập test.
"""
import argparse
import json
import logging

import numpy as np
import pandas as pd
from sklearn.metrics import balanced_accuracy_score, recall_score

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.evaluate import regression_metrics, rpss
from mekong.forecasting.models import (GRID, SIMPLICITY, decide, make_classifier, make_regressor,
                                       residual_probs, residual_quantiles, season_of_target, tune_bias)
from mekong.forecasting.preprocess import (load_model_input, select_features, time_series_folds,
                                           train_val)

log = logging.getLogger("forecasting.train")
GAP_LIMIT = 0.15     # loại cấu hình có BA train − BA CV > 0,15 (FLOW 3.3)
KEY = ["fold", "date", "station"]


def fold_name(test):
    return "val" if (test["split"] == "val").all() else str(test["date"].dt.year.iloc[0])


def cv_predict(data, fc, name, p):
    """Fit trên từng fold. Trả (oof_test, oof_train) có cột fold và p0..p2 (phân loại) hoặc reg (hồi quy)."""
    folds = time_series_folds(data, fc["cv_test_years"], fc["cv_gap_months"], fc.get("cv_include_val", True))
    X, out_te, out_tr = select_features(data, fc), [], []
    for tr, te in folds:
        f = fold_name(data.iloc[te])
        te_df = data.iloc[te][["date", "station", "y_reg", "y_cls"]].assign(fold=f)
        tr_df = data.iloc[tr][["date", "station", "y_reg", "y_cls"]].assign(fold=f)
        if name == "ridge_hgb":
            m = make_regressor(p, fc).fit(X.iloc[tr], data["y_reg"].iloc[tr])
            te_df["reg"], tr_df["reg"] = m.predict(X.iloc[te]), m.predict(X.iloc[tr])
        else:
            m = make_classifier(name, p, fc).fit(X.iloc[tr], data["y_cls"].iloc[tr])
            te_df[["p0", "p1", "p2"]] = m.predict_proba(X.iloc[te])
            tr_df[["p0", "p1", "p2"]] = m.predict_proba(X.iloc[tr])
        out_te.append(te_df)
        out_tr.append(tr_df)
    return pd.concat(out_te, ignore_index=True), pd.concat(out_tr, ignore_index=True)


def leave_fold_residuals(oof, h):
    """{fold: {"dry": r, "wet": r}}: sai số OOF của MỌI fold khác (không dùng sai số của chính fold đó)."""
    r = (oof["y_reg"] - oof["reg"]).to_numpy()
    season, fold = season_of_target(oof["date"], h), oof["fold"].to_numpy()
    return {f: {s: r[(fold != f) & (season == s)] for s in ("dry", "wet")} for f in np.unique(fold)}


def add_reg_probs(frame, pools, h, thresholds):
    season, fold = season_of_target(frame["date"], h), frame["fold"].to_numpy()
    prob = np.zeros((len(frame), 3))
    for f, pool in pools.items():
        m = fold == f
        prob[m] = residual_probs(frame["reg"].to_numpy()[m], season[m], pool, thresholds)
    frame[["p0", "p1", "p2"]] = prob
    return frame


def score(oof, tr, clim, bias):
    """BA từng fold (sau bias), BA train trung bình, recall Hạn OOF, RPSS so với climatology xác suất."""
    oof = oof.assign(cls=decide(oof[["p0", "p1", "p2"]].to_numpy(), bias))
    tr = tr.assign(cls=decide(tr[["p0", "p1", "p2"]].to_numpy(), bias))
    ba = lambda d: balanced_accuracy_score(d["y_cls"], d["cls"])
    per_fold = oof.groupby("fold").apply(ba)
    train_ba = tr.groupby("fold").apply(ba).mean()
    ref = oof[KEY].merge(clim, on=KEY, how="left")[["p0", "p1", "p2"]].to_numpy()
    return oof, {"cv_ba_mean": per_fold.mean(), "cv_ba_std": per_fold.std(), "val_ba": per_fold.get("val"),
                 "train_ba": train_ba, "train_minus_cv": train_ba - per_fold.mean(),
                 "drought_recall": recall_score(oof["y_cls"] == 0, oof["cls"] == 0, zero_division=0),
                 "rpss": rpss(oof[["p0", "p1", "p2"]].to_numpy(), ref, oof["y_cls"])}


def reliability(oof, edges=(0, 0.1, 0.25, 0.5, 0.75, 1.0)):
    """So P(Hạn) dự báo trung bình với tỉ lệ Hạn thật theo 5 khoảng; gap > 0,10 thì cân nhắc Platt."""
    b = pd.cut(oof["p0"], edges, include_lowest=True)
    t = oof.assign(obs=(oof["y_cls"] == 0)).groupby(b, observed=False).agg(
        n=("obs", "size"), p_mean=("p0", "mean"), obs_rate=("obs", "mean"))
    return t.assign(gap=(t["p_mean"] - t["obs_rate"]).abs()).reset_index(names="bin")


def run_horizon(cfg, h, quick=False):
    fc, th = cfg["forecasting"], cfg["forecasting"]["class_thresholds"]
    data = train_val(load_model_input(cfg, h))
    clim = pd.read_csv(get_path(cfg, "processed") / f"oof_baseline_h{h}.csv", parse_dates=["date"])
    clim = clim[clim["model"] == "climatology"][KEY + ["p0", "p1", "p2"]].astype({"fold": str})
    rows, best = [], {}
    for name, grid in GRID.items():
        for p in grid[:1] if quick else grid:
            oof, tr = cv_predict(data, fc, name, p)
            if name == "ridge_hgb":
                pools = leave_fold_residuals(oof, h)
                oof, tr = add_reg_probs(oof, pools, h, th), add_reg_probs(tr, pools, h, th)
            bias, recall_ok = tune_bias(oof["y_cls"], oof[["p0", "p1", "p2"]].to_numpy())
            oof, s = score(oof, tr, clim, bias)
            if name == "ridge_hgb":
                s["rmse"] = regression_metrics(oof["y_reg"], oof["reg"])["rmse"]
            s.update(horizon=h, candidate=name, params=json.dumps(p), bias=json.dumps(bias),
                     recall_ok=recall_ok, passes_gap=s["train_minus_cv"] <= GAP_LIMIT)
            rows.append(s)
            log.info("h%d %-9s %s: CV %.3f ± %.3f | val %.3f | train−CV %.3f | bias %s",
                     h, name, p, s["cv_ba_mean"], s["cv_ba_std"], s["val_ba"], s["train_minus_cv"], bias)
            if s["passes_gap"] and (name not in best or s["cv_ba_mean"] > best[name][0]["cv_ba_mean"]):
                best[name] = (s, p, bias, oof)
            if name == "ridge_hgb" and ("reg_head" not in best or s["rmse"] < best["reg_head"][0]["rmse"]):
                best["reg_head"] = (s, p, bias, oof)
    return pd.DataFrame(rows), best


def choose(best):
    """Max BA trung bình 10 fold; chênh < 0,01 thì lấy ứng viên đơn giản hơn (FLOW 3.4 bước 1)."""
    cands = [(k, v) for k, v in best.items() if k != "reg_head"]
    if not cands:
        raise RuntimeError("không ứng viên nào qua cổng train − CV ≤ 0,15")
    top = max(v[0]["cv_ba_mean"] for _, v in cands)
    near = [(k, v) for k, v in cands if v[0]["cv_ba_mean"] >= top - 0.01]
    return min(near, key=lambda kv: SIMPLICITY[kv[0]])


def oof_table(oof, roof, h):
    """OOF ghép: lớp/xác suất của mô hình chọn + SPEI và q10–q90 của đầu hồi quy (sai số bỏ fold)."""
    merged = oof.drop(columns=[c for c in ("reg",) if c in oof]).merge(roof[KEY + ["reg"]], on=KEY)
    season, fold = season_of_target(merged["date"], h), merged["fold"].to_numpy()
    q10, q90 = np.empty(len(merged)), np.empty(len(merged))
    for f, pool in leave_fold_residuals(roof, h).items():
        m = fold == f
        q10[m], q90[m] = residual_quantiles(merged["reg"].to_numpy()[m], season[m], pool)
    return merged.assign(q10=q10, q90=q90).rename(columns={"reg": "spei_pred"})


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--horizon", type=int, nargs="*")
    ap.add_argument("--quick", action="store_true")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    setup_logging("train", cfg)
    fc = cfg["forecasting"]
    rep, md = get_path(cfg, "reports", mkdir=True), get_path(cfg, "models", mkdir=True)
    proc = get_path(cfg, "processed")
    tables, chosen = [], []
    for h in args.horizon or fc["horizons"]:
        table, best = run_horizon(cfg, h, args.quick)
        tables.append(table)
        name, (s, p, bias, oof) = choose(best)
        rs, rp, _, roof = best["reg_head"]
        merged = oof_table(oof, roof, h)
        merged.to_csv(proc / f"oof_h{h}.csv", index=False)
        reliability(merged).to_csv(rep / f"week4_reliability_h{h}.csv", index=False)

        r = (roof["y_reg"] - roof["reg"]).to_numpy()
        season = season_of_target(roof["date"], h)
        (md / f"residuals_h{h}.json").write_text(json.dumps(
            {k: np.round(r[season == k], 4).tolist() for k in ("dry", "wet")}))
        cover = float(((merged["y_reg"] >= merged["q10"]) & (merged["y_reg"] <= merged["q90"])).mean())
        sel = {"horizon": h, "candidate": name, "params": p, "bias": bias, "reg_params": rp,
               "cv_ba_mean": s["cv_ba_mean"], "cv_ba_std": s["cv_ba_std"], "val_ba": s["val_ba"],
               "train_minus_cv": s["train_minus_cv"], "drought_recall_oof": s["drought_recall"],
               "rpss_oof": s["rpss"], "reg_rmse_oof": rs["rmse"], "q_coverage_oof": cover}
        (md / f"selection_h{h}.json").write_text(json.dumps(sel, indent=2, default=float))
        chosen.append(sel)
        log.info("h%d CHỌN %s %s bias %s: CV %.3f, val %.3f, recall %.3f, RPSS %.3f, phủ q10–q90 %.2f",
                 h, name, p, bias, s["cv_ba_mean"], s["val_ba"], s["drought_recall"], s["rpss"], cover)

    pd.concat(tables).round(4).to_csv(rep / "week4_cv_results.csv", index=False)
    out = pd.DataFrame(chosen).drop(columns=["params", "reg_params"]).round(3)
    out.to_csv(rep / "week4_selection.csv", index=False)
    print(out.to_string(index=False))


if __name__ == "__main__":
    main()
```

**Lệnh:**

```bash
make train ARGS="--horizon 1 --quick"   # ~1 phút, bắt lỗi
make train                              # đầy đủ 3 horizon, ~25 phút trên máy dev
make calibrate                          # bước 2.2b, vài giây
column -s, -t < reports/week4_selection.csv
```

**Kết quả chạy thử (29/10, CV 10 fold, chưa chạm test):**

*Mô hình được chọn (`week4_selection.csv`, sau `make calibrate`):*

| h | Ứng viên chọn | Tham số | Bias (Hạn, Ẩm) | BA CV (TB 10 fold) ± SD | BA val (fold 10) | Train − CV | Recall Hạn OOF | RPSS OOF gốc → hiệu chỉnh | Phủ q10–q90 OOF |
|---|---|---|---|---|---|---|---|---|---|
| 1 | logit_hgb | C 0,01; depth 2; leaf 50 | (0,4; 0,6) | **0,764 ± 0,080** | 0,745 | 0,108 | 0,851 | 0,364 → **0,421** | 0,79 |
| 2 | ridge_hgb | α 30; depth 2; leaf 30 | (1,6; 1,0) | **0,634 ± 0,122** | 0,619 | 0,130 | 0,755 | 0,272 (không hiệu chỉnh) | 0,77 |
| 3 | logit | C 0,003 | (0,5; 0,4) | **0,484 ± 0,125** | 0,523 | 0,134 | 0,830 | −0,032 → **0,096** | 0,77 |

*Cấu hình tốt nhất của từng ứng viên (đủ để thấy vì sao chọn như trên):*

| h | Ứng viên | BA CV | BA val | Train − CV | Qua cổng ≤ 0,15? |
|---|---|---|---|---|---|
| 1 | logit_hgb | 0,764 | 0,745 | 0,108 | ✓ |
| 1 | ridge_hgb | 0,757 | 0,755 | 0,072 | ✓ |
| 1 | logit | 0,750 | 0,688 | 0,066 | ✓ |
| 2 | ridge_hgb | 0,634 | 0,619 | 0,130 | ✓ |
| 2 | logit_hgb | 0,615 | 0,642 | **0,221** | ✗ loại |
| 2 | logit | 0,599 | 0,591 | 0,133 | ✓ |
| 3 | logit_hgb | 0,530 | 0,531 | **0,347** | ✗ loại |
| 3 | ridge_hgb | 0,502 | 0,407 | **0,157** | ✗ loại |
| 3 | logit | 0,484 | 0,523 | 0,134 | ✓ |

33/63 cấu hình bị cổng overfit loại. So với baseline cùng 10 fold (Sprint 1): h1 0,764 vs Persistence 0,612; h2 0,634 vs ARX 0,527; h3 0,484 vs Damped persistence 0,406.

**Đọc kết quả:**

1. **Khớp khuyến nghị FLOW 3.3** mà không ép: h1 thắng là Logistic + HGB nông, h2 là Ridge + HGB hồi quy, h3 là Logistic đơn giản.
2. **Mở rộng lưới bias từ ±1,5 lên ±2,0** (lần chạy đầu bias h2 chạm biên 1,5): h2 tăng CV 0,621 → 0,634, val 0,591 → 0,619. Bias hiện nằm trong lưới.
3. **h3 vẫn yếu đúng như FLOW 4.3**: CV 0,48, dao động lớn giữa các năm (± 0,125); cách biệt so với baseline mỏng nên E1d trên test là rủi ro thật.
4. **Hiệu chỉnh xác suất (mục 2.2b):** xác suất gốc của bộ phân loại `balanced` bị thổi phồng (h1: dự báo P(Hạn) 0,87 nhưng tần suất thật 0,65; h3: 0,81 so với 0,29). Hiệu chỉnh kéo RPSS h3 từ âm sang dương. Nếu không hiệu chỉnh, E1e gần như chắc trượt.
5. **Cần bạn xem:** bias Ẩm dương lớn ở h2 (1,0) làm mô hình hay báo "Ẩm" khi P(Ẩm) chỉ ~0,35 (ví dụ ở 2.6). Đây là đánh đổi để tối đa BA (lớp Ẩm hiếm ở val/test); nếu nghiệp vụ không muốn báo Ẩm nhiều, thu hẹp lưới b_Ẩm về [−1; 0,5] và ghi vào PREREGISTRATION **trước** khi chạy test.

## 2.2b. Hiệu chỉnh xác suất của đầu phân loại (Thứ Năm 05/11, ~1 giờ)

**Vấn đề đo được 29/10:** bộ phân loại `class_weight="balanced"` cố ý đẩy P(Hạn) lên để bắt được hạn. Hệ quả: xác suất trên bản đồ bị **thổi phồng** (h1: nhóm dự báo 0,75–1 có P trung bình 0,87 nhưng tần suất Hạn thật 0,65; h3: 0,81 so với 0,29) và RPSS h3 âm.

**Cách làm (tách quyết định lớp khỏi xác suất hiển thị):**

1. **Lớp** vẫn = xác suất gốc + bias đã chọn ở 2.2 → BA và recall **không đổi**.
2. **Xác suất hiển thị và dùng cho RPSS** = Platt đa lớp: Logistic 3 lớp trên `log p` gốc.
3. Đánh giá trung thực bằng **hiệu chỉnh bỏ fold**: fold k dùng bộ hiệu chỉnh fit trên 9 fold còn lại.
4. Chỉ giữ khi RPSS OOF tăng; không áp cho `ridge_hgb` (xác suất đã suy từ phân phối sai số; thử nghiệm cho thấy hiệu chỉnh làm RPSS h2 giảm 0,272 → 0,195).
5. Bộ hiệu chỉnh cuối fit trên toàn bộ OOF, lưu `calibrator_h{h}.joblib`, được đóng băng cùng mô hình.

**Kết quả chạy thử:**

| h | RPSS OOF gốc | RPSS OOF hiệu chỉnh | Giữ? | Lệch reliability lớn nhất |
|---|---|---|---|---|
| 1 | 0,364 | **0,421** | ✓ | 0,27 → 0,18 |
| 2 | 0,272 | — | (hồi quy) | 0,20 |
| 3 | −0,032 | **0,096** | ✓ | 0,52 → 0,16 |

> **Ghi vào PREREGISTRATION trước khi chạy test:** "Lớp quyết bằng xác suất gốc + bias; xác suất báo cáo và RPSS dùng bản hiệu chỉnh Platt chọn trên OOF." Thử chọn lớp trên xác suất đã hiệu chỉnh (bias chỉnh lại) làm BA CV giảm (h3: 0,484 → 0,416), nên **không** làm.

**File mới `src/mekong/forecasting/calibrate.py`:**

```python
"""Hiệu chỉnh xác suất (Platt đa lớp trên log-xác suất OOF) cho đầu PHÂN LOẠI, chạy sau train.py.

Chạy:  python -m mekong.forecasting.calibrate
Vì sao: Logistic/HGB với class_weight="balanced" cố ý đẩy P(Hạn) lên để bắt được hạn, nên xác suất
hiển thị bị thổi phồng (P = 0,87 nhưng tần suất thật 0,65) và RPSS thấp.
Quy tắc (ghi trong PREREGISTRATION):
  - LỚP vẫn quyết bằng xác suất gốc + bias đã chọn (giữ nguyên BA, recall).
  - XÁC SUẤT hiển thị và dùng cho RPSS = bản đã hiệu chỉnh.
  - Chỉ giữ bộ hiệu chỉnh khi RPSS OOF (hiệu chỉnh bỏ fold: fold k dùng bộ fit trên 9 fold còn lại) TĂNG.
  - Không áp cho ứng viên ridge_hgb (xác suất đã suy từ phân phối sai số).
Đầu ra: models/calibrator_h{h}.joblib, cập nhật selection_h{h}.json ("calibrated"), oof_h{h}.csv (p0..p2 hiệu chỉnh,
        p0_raw..p2_raw gốc), reports/week4_reliability_h{h}.csv, reports/week4_calibration.csv
"""
import argparse
import json

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.evaluate import rpss
from mekong.forecasting.train import KEY, reliability

P, P_RAW = ["p0", "p1", "p2"], ["p0_raw", "p1_raw", "p2_raw"]


def _logp(prob):
    return np.log(np.clip(np.asarray(prob, dtype=float), 1e-6, 1))


def fit_calibrator(prob, y):
    return LogisticRegression(C=1.0, max_iter=2000).fit(_logp(prob), y)


def apply_calibrator(cal, prob):
    return cal.predict_proba(_logp(prob))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    log = setup_logging("calibrate", cfg)
    md, proc, rep = get_path(cfg, "models"), get_path(cfg, "processed"), get_path(cfg, "reports")
    rows = []
    for h in cfg["forecasting"]["horizons"]:
        sel_path = md / f"selection_h{h}.json"
        sel = json.loads(sel_path.read_text())
        oof = pd.read_csv(proc / f"oof_h{h}.csv", parse_dates=["date"]).astype({"fold": str})
        if "p0_raw" in oof:                                   # chạy lại: luôn bắt đầu từ xác suất gốc
            oof[P] = oof[P_RAW].to_numpy()
        clim = pd.read_csv(proc / f"oof_baseline_h{h}.csv", parse_dates=["date"]).astype({"fold": str})
        ref = oof[KEY].merge(clim[clim["model"] == "climatology"], on=KEY, how="left")[P].to_numpy()
        raw, y = oof[P].to_numpy(), oof["y_cls"].to_numpy()
        cal_path = md / f"calibrator_h{h}.joblib"
        if sel["candidate"] == "ridge_hgb":
            sel["calibrated"] = False
            rows.append({"horizon": h, "candidate": sel["candidate"], "rpss_raw": rpss(raw, ref, y),
                         "rpss_calibrated": None, "kept": False})
        else:
            q = np.zeros_like(raw)
            for f in oof["fold"].unique():
                m = (oof["fold"] == f).to_numpy()
                q[m] = apply_calibrator(fit_calibrator(raw[~m], y[~m]), raw[m])
            r_raw, r_cal = rpss(raw, ref, y), rpss(q, ref, y)
            keep = r_cal > r_raw
            sel["calibrated"], sel["rpss_oof_calibrated"] = bool(keep), r_cal
            if keep:
                joblib.dump(fit_calibrator(raw, y), cal_path)
                oof = oof.assign(**{c: raw[:, i] for i, c in enumerate(P_RAW)}, **{c: q[:, i] for i, c in enumerate(P)})
            rows.append({"horizon": h, "candidate": sel["candidate"], "rpss_raw": r_raw, "rpss_calibrated": r_cal,
                         "kept": keep})
            log.info("h%d %s: RPSS OOF %.3f -> %.3f (%s)", h, sel["candidate"], r_raw, r_cal,
                     "giữ hiệu chỉnh" if keep else "bỏ")
        if not sel["calibrated"] and cal_path.exists():
            cal_path.unlink()
        sel_path.write_text(json.dumps(sel, indent=2, default=float))
        oof.to_csv(proc / f"oof_h{h}.csv", index=False)
        reliability(oof).to_csv(rep / f"week4_reliability_h{h}.csv", index=False)
    out = pd.DataFrame(rows).round(3)
    out.to_csv(rep / "week4_calibration.csv", index=False)
    print(out.to_string(index=False))


if __name__ == "__main__":
    main()
```

## 2.3. Phản hồi sớm về h2 (Thứ Năm 05/11, buổi chiều)

Quy tắc đã ghi sẵn (dùng `cv_ba_mean` h2 của `week4_selection.csv`):

| BA CV h2 | Hành động |
|-----------|-----------|
| ≥ 0,60 | Đi tiếp |
| 0,55 – 0,60 | Phương án R1 tối đa **4 giờ**, chỉ đánh giá trên CV: (1) đặc trưng xu hướng, (2) tương tác `month_sin/cos × oni_lag2`, (3) SPEI-3 trung bình 13 trạm. Giữ khi CV tăng ≥ 0,01 **và** val không giảm |
| < 0,55 | Cam kết h1; h2 báo cáo trung thực theo E1c |

Kết quả 29/10: h2 CV = 0,634 → **đi tiếp**, nhưng khoảng dao động giữa các fold lớn (± 0,11), nên E1c trên test vẫn là rủi ro thật (FLOW 4.3: "trung bình – khá").

## 2.4. Đánh giá test đúng một lần (Thứ Sáu 06/11)

**Thuật toán (`select.py --run-test`):**

1. Dừng nếu thiếu `docs/PREREGISTRATION.md` hoặc đã có `reports/TEST_RUN.lock` (trừ `--force-test`).
2. Với mỗi h: fit lại ứng viên đã chọn + đầu hồi quy trên **train + val** (1997-04 → 2021-09), cùng tham số và bias đã chọn trên OOF.
3. Dự báo 585 dòng test (2022-01 → 2025-09) **và** 3 tháng đệm 2021-10 → 12 (chỉ để SRI có đủ chuỗi; không chấm).
4. Fit 5 baseline trên train + val, dự báo test.
5. Tính: chỉ số phân loại; CI 95% bootstrap theo tháng cho BA, recall Hạn, RPSS; skill RMSE vs Persistence; độ phủ q10–q90; BA mọi baseline; **hiệu số BA theo cặp** với từng baseline; BA theo trạm/vùng/mùa; tỉ lệ khớp lớp – SPEI.
6. Lưu mô hình, `metadata_h{h}.json` (tham số, bias, commit, SHA nguồn), `test_pred_h{h}.csv`.
7. Ghi `week4_test_results.json`, rồi `TEST_RUN.lock` (giờ + commit). In E1a–E1g ✓/✗.

**Sau khi xem kết quả:** không chỉnh gì. Trượt thì làm theo mục 5 của PREREGISTRATION.

**File mới `src/mekong/forecasting/select.py`:**

```python
"""Fit lại mô hình đã chọn trên train + val, đánh giá test MỘT lần, lưu mô hình (FLOW 3.4 bước 3).

Chạy:  python -m mekong.forecasting.select --run-test       (sau train.py và sau khi có PREREGISTRATION.md)
       --force-test: chỉ khi bắt buộc chạy lại; phải ghi lý do và CẢ HAI kết quả vào báo cáo
Đầu ra:
  models/drought_cls_h{h}.joblib (nếu mô hình chọn là phân loại), models/drought_reg_h{h}.joblib
  models/metadata_h{h}.json
  data/processed/test_pred_h{h}.csv
  reports/week4_test_results.json, reports/TEST_RUN.lock
"""
import argparse
import json
import logging
import subprocess
import sys
from datetime import datetime

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import balanced_accuracy_score

from mekong.config import ROOT, get_path, load_config, setup_logging
from mekong.forecasting.baseline import make_baselines
from mekong.forecasting.evaluate import (bootstrap_ci, by_group, classification_metrics,
                                         drought_recall, interval_coverage, paired_bootstrap,
                                         regression_metrics, rpss)
from mekong.forecasting.models import (decide, make_classifier, make_regressor, residual_probs,
                                       residual_quantiles, season_of_target)
from mekong.forecasting.preprocess import (load_model_input, select_features, split_frames, to_class,
                                           train_val)
from mekong.quality.freeze import file_sha256

log = logging.getLogger("forecasting.select")
PREREG = ROOT / "docs" / "PREREGISTRATION.md"


def git_commit():
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True,
                              text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def fit_operational(cfg, h, data):
    """Fit mô hình chọn + đầu hồi quy trên `data` (train + val), cùng tham số và bias đã chọn trên OOF."""
    fc, md = cfg["forecasting"], get_path(cfg, "models")
    sel = json.loads((md / f"selection_h{h}.json").read_text())
    X = select_features(data, fc)
    reg = make_regressor(sel["reg_params"], fc).fit(X, data["y_reg"])
    clf = None if sel["candidate"] == "ridge_hgb" else make_classifier(sel["candidate"], sel["params"], fc).fit(X, data["y_cls"])
    return sel, clf, reg


def predict_frame(cfg, h, df, sel, clf, reg, residuals):
    """Dự báo đầy đủ (xác suất, lớp, SPEI, q10–q90) cho các dòng df."""
    fc = cfg["forecasting"]
    X = select_features(df, fc)
    y_hat = reg.predict(X)
    season = season_of_target(df["date"], h)
    raw = (residual_probs(y_hat, season, residuals, fc["class_thresholds"]) if clf is None
           else clf.predict_proba(X))
    cls = decide(raw, sel["bias"])                 # lớp: xác suất gốc + bias (đã chọn trên OOF)
    prob = raw
    if sel.get("calibrated"):                      # xác suất hiển thị / RPSS: bản đã hiệu chỉnh (calibrate.py)
        from mekong.forecasting.calibrate import apply_calibrator
        prob = apply_calibrator(joblib.load(get_path(cfg, "models") / f"calibrator_h{h}.joblib"), raw)
    q10, q90 = residual_quantiles(y_hat, season, residuals)
    return pd.DataFrame({"date": df["date"].to_numpy(), "station": df["station"].to_numpy(),
                         "spei_pred": y_hat, "q10": q10, "q90": q90,
                         "p_drought": prob[:, 0], "p_normal": prob[:, 1], "p_wet": prob[:, 2],
                         "cls": cls})


def evaluate_test(cfg, h, trval, test, pred):
    fc = cfg["forecasting"]
    y, dates = test["y_cls"].to_numpy(), test["date"]
    prob = pred[["p_drought", "p_normal", "p_wet"]].to_numpy()
    base = {}
    for b in make_baselines(fc):
        reg_b, cls_b, prob_b = b.fit(trval).predict(test)
        base[b.name] = {"reg": reg_b, "cls": cls_b, "prob": prob_b}
    clim_p, pers_reg = base["climatology"]["prob"], base["persistence"]["reg"]
    rpss_fn = lambda yy, pp: rpss(pp[:, :3], pp[:, 3:], yy)
    res = {
        "model": classification_metrics(y, pred["cls"]),
        "ci95": {"balanced_accuracy": bootstrap_ci(y, pred["cls"], dates, balanced_accuracy_score)[1:],
                 "drought_recall": bootstrap_ci(y, pred["cls"], dates, drought_recall)[1:],
                 "rpss": bootstrap_ci(y, np.hstack([prob, clim_p]), dates, rpss_fn)[1:]},
        "rpss": rpss(prob, clim_p, y),
        "regression": regression_metrics(test["y_reg"], pred["spei_pred"], y_ref=pers_reg),
        "interval_coverage_q10_q90": interval_coverage(test["y_reg"], pred["q10"], pred["q90"]),
        "baselines": {k: {**classification_metrics(y, v["cls"]), "rpss": rpss(v["prob"], clim_p, y)}
                      for k, v in base.items()},
        "paired_ba_vs": {k: paired_bootstrap(y, pred["cls"], v["cls"], dates, balanced_accuracy_score)
                         for k, v in base.items()},
        "by_group_ba": by_group(test.assign(pred=pred["cls"].to_numpy()), "y_cls", "pred",
                                balanced_accuracy_score).to_dict("records"),
        # lớp từ đầu phân loại và lớp suy từ SPEI dự báo có khớp nhau không (cùng câu chuyện trên UI)
        "cls_vs_spei_agreement": float(np.mean(pred["cls"].to_numpy()
                                               == to_class(pred["spei_pred"], fc["class_thresholds"]))),
        "n_test": int(len(test)), "n_drought_test": int((y == 0).sum()),
    }
    return res


def criteria(results):
    """Tiêu chí FLOW 4.2, đã ghi sẵn trong PREREGISTRATION.md."""
    r = {h: results[f"h{h}"] for h in (1, 2, 3)}
    ba = lambda h: r[h]["model"]["balanced_accuracy"]
    beats = lambda h, k: r[h]["paired_ba_vs"][k]["lo"] > 0
    cover = [r[h]["interval_coverage_q10_q90"] for h in r]
    return [
        {"id": "E1a", "text": "BA h1 ≥ 0,60", "passed": ba(1) >= 0.60},
        {"id": "E1b", "text": "Recall Hạn h1 ≥ 0,60", "passed": r[1]["model"]["drought_recall"] >= 0.60},
        {"id": "E1c", "text": "BA h2 ≥ 0,60", "passed": ba(2) >= 0.60},
        {"id": "E1d", "text": "BA h3 > Persistence và > Climatology (CI hiệu số > 0)",
         "passed": beats(3, "persistence") and beats(3, "climatology")},
        {"id": "E1e", "text": "RPSS > 0 ở cả 3 horizon", "passed": all(r[h]["rpss"] > 0 for h in r)},
        {"id": "E1f", "text": "Skill RMSE so với Persistence > 0 ở cả 3 horizon",
         "passed": all(r[h]["regression"]["skill_rmse"] > 0 for h in r)},
        {"id": "E1g", "text": "Độ phủ q10–q90 trong 70–90%", "passed": all(0.70 <= c <= 0.90 for c in cover)},
    ]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--run-test", action="store_true", required=True)
    ap.add_argument("--force-test", action="store_true")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    setup_logging("select", cfg)
    fc = cfg["forecasting"]
    rep, md, proc = get_path(cfg, "reports", mkdir=True), get_path(cfg, "models"), get_path(cfg, "processed")
    lock = rep / "TEST_RUN.lock"
    if not PREREG.exists():
        sys.exit(f"thiếu {PREREG}: đăng ký trước chỉ số rồi mới được chạy test (FLOW 3.4 bước 2)")
    if lock.exists() and not args.force_test:
        sys.exit(f"test đã chạy lúc {lock.read_text().strip()}: không chạy lại")

    results = {}
    for h in fc["horizons"]:
        data = load_model_input(cfg, h)
        trval, test = train_val(data), split_frames(data)["test"]
        sel, clf, reg = fit_operational(cfg, h, trval)
        residuals = json.loads((md / f"residuals_h{h}.json").read_text())
        pred = predict_frame(cfg, h, test, sel, clf, reg, residuals)
        # hindcast cho SRI: 3 tháng đệm cuối val (2021-10 → 12) + test, cùng mô hình train + val
        tail = data[(data["split"] == "gap") & (data["date"] > trval["date"].max())]
        hind = pd.concat([predict_frame(cfg, h, tail, sel, clf, reg, residuals).assign(split="gap"),
                          pred.assign(split="test")], ignore_index=True)
        hind.to_csv(proc / f"test_pred_h{h}.csv", index=False)
        results[f"h{h}"] = {"candidate": sel["candidate"], "params": sel["params"], "bias": sel["bias"],
                            **evaluate_test(cfg, h, trval, test, pred)}
        if clf is not None:
            joblib.dump(clf, md / f"drought_cls_h{h}.joblib")
        joblib.dump(reg, md / f"drought_reg_h{h}.joblib")
        src = proc / f"model_input_h{h}.csv"
        meta = {"horizon": h, **{k: sel[k] for k in ("candidate", "params", "bias", "reg_params")},
                "calibrated": bool(sel.get("calibrated")),
                "fit_on": "train + val (1997-04 → 2021-09)", "class_names": fc["class_names"],
                "model_version": fc["model_version"], "source": src.name, "source_sha256": file_sha256(src),
                "trained": datetime.now().isoformat(timespec="seconds"), "commit": git_commit()}
        (md / f"metadata_h{h}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2, default=float))
        m = results[f"h{h}"]
        log.info("h%d %s: test BA %.3f [%.3f; %.3f], recall Hạn %.3f, RPSS %.3f, phủ %.2f",
                 h, sel["candidate"], m["model"]["balanced_accuracy"], *m["ci95"]["balanced_accuracy"],
                 m["model"]["drought_recall"], m["rpss"], m["interval_coverage_q10_q90"])

    results["criteria"] = criteria(results)
    (rep / "week4_test_results.json").write_text(json.dumps(results, ensure_ascii=False, indent=2, default=float))
    lock.write_text(f"{datetime.now().isoformat(timespec='seconds')} commit={git_commit()}\n")
    for c in results["criteria"]:
        print(f"{'✓' if c['passed'] else '✗'} {c['id']} {c['text']}")


if __name__ == "__main__":
    main()
```

**Lệnh:**

```bash
git status                  # sạch, đang ở commit sẽ ghi vào lock
make select-test
python -m json.tool reports/week4_test_results.json | less
cat reports/TEST_RUN.lock
```

**Kiểm tra code path (đã chạy, không dùng test thật):** trên bản sao, gắn nhãn `val` thành `test` và chỉ dùng `train` làm dữ liệu học. Kết quả: chạy hết 3 horizon, ghi đủ JSON (3 horizon + 7 tiêu chí), lock, mô hình, metadata; chạy lại lần 2 bị chặn bởi lock. Số liệu của lần chạy giả này **không có ý nghĩa** và không được báo cáo.

## 2.5. Ngưỡng SRI, đóng băng mô hình (Thứ Bảy 07/11)

**Thứ tự bắt buộc:** ngưỡng SRI học trên OOF → đóng băng → mới dự báo vận hành.

```bash
make calibrate              # (nếu chưa chạy) models/calibrator_h*.joblib
make sri-thresholds         # models/sri_thresholds.json (p60, p85 trên SPEI dự báo OOF)
make freeze-model           # models/FROZEN.sha256 + models/config_frozen.yaml
make check-model            # FROZEN OK
git add -f models/FROZEN.sha256 models/metadata_h*.json models/selection_h*.json models/residuals_h*.json \
           models/sri_thresholds.json models/config_frozen.yaml reports/week4_test_results.json reports/TEST_RUN.lock
git commit -m "Đóng băng mô hình v1 (đã chấm test một lần)"
git tag -a model-v1 -m "Mô hình chốt $(date +%F), trước khi nhận dữ liệu 2026-10"
```

File `.joblib` (mô hình + `calibrator_h*.joblib`) không commit (gitignore): nén `models/*.joblib` đưa lên GitHub Release, ghi đường dẫn vào README. Trên máy khác, tải về rồi `make check-model`.

**File mới `src/mekong/forecasting/frozen.py`:**

```python
"""Đóng băng mô hình (FLOW 3.4 bước 4) và kiểm tra trước mọi lần dự báo.

Chạy:  python -m mekong.forecasting.frozen --write   ghi models/FROZEN.sha256 + models/config_frozen.yaml
       python -m mekong.forecasting.frozen --check   thoát 1 nếu file mô hình bị đổi/mất
"""
import argparse
import shutil
import sys

from mekong.config import DEFAULT_CONFIG, get_path, load_config
from mekong.quality.freeze import file_sha256, read_manifest

PATTERNS = ["drought_*_h*.joblib", "calibrator_h*.joblib", "metadata_h*.json", "residuals_h*.json", "selection_h*.json",
            "sri_thresholds.json", "config_frozen.yaml"]


def frozen_files(md):
    return sorted({p for pat in PATTERNS for p in md.glob(pat)})


def write(cfg):
    md = get_path(cfg, "models")
    shutil.copy2(DEFAULT_CONFIG, md / "config_frozen.yaml")
    files = frozen_files(md)
    (md / "FROZEN.sha256").write_text("".join(f"{file_sha256(p)}  {p.name}\n" for p in files))
    print(f"đã đóng băng {len(files)} file -> {md / 'FROZEN.sha256'}")


def check(cfg):
    """Trả danh sách lỗi (rỗng = OK). Dùng trong predict, API và job tháng."""
    md = get_path(cfg, "models")
    path = md / "FROZEN.sha256"
    if not path.exists():
        return [f"chưa có {path}"]
    errors = []
    for name, digest in read_manifest(path).items():
        p = md / name
        if not p.exists():
            errors.append(f"[MẤT] {name}")
        elif file_sha256(p) != digest:
            errors.append(f"[ĐỔI] {name}")
    return errors


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--write", action="store_true")
    g.add_argument("--check", action="store_true")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    if args.write:
        write(cfg)
        return
    errors = check(cfg)
    print("\n".join(errors) or "FROZEN OK")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
```

**Quy tắc sau khi đóng băng:** không huấn luyện lại, không đổi bias, không đổi mục `forecasting:` trong config. Bắt buộc đổi → `model-v2`, đóng băng riêng, không ghi đè v1 (FLOW 9).

## 2.6. Dự báo vận hành và SHAP (Thứ Bảy – Chủ Nhật 07–08/11)

**`predict.py` – thuật toán:**

1. `frozen.check` (sai là dừng).
2. Lấy 13 dòng của tháng phát hành từ `dataset_monthly_full.csv`. Thiếu đặc trưng: in tên cột và dừng; **không điền giá trị giả**.
3. `--allow-lag-fallback`: chỉ với cột dữ liệu ngoài công bố chậm (`oni_*`, `dmi_*`, `q_*`), lấy giá trị của tháng t−1 (tức trễ thêm 1 tháng) và ghi vào cột `data_note`.
4. Với mỗi h: `predict_frame` (cùng hàm đã dùng khi chấm test → dự báo vận hành và test dùng chung một đường code).
5. Ghi `forecast_<YYYY-MM>.csv` đúng `schemas.FORECAST_COLUMNS` + `data_note`.

**File mới `src/mekong/forecasting/predict.py`:**

```python
"""Dự báo vận hành cho tháng phát hành t bằng mô hình ĐÃ ĐÓNG BĂNG.

Chạy:  python -m mekong.forecasting.predict --month 2026-10 [--allow-lag-fallback]
Đầu ra: data/processed/forecast_<YYYY-MM>.csv  (cột = mekong.api.schemas.FORECAST_COLUMNS + data_note)
--allow-lag-fallback: ONI/DMI/GloFAS công bố chậm -> cột chỉ số khí hậu còn trống ở tháng t được lấy
                      giá trị của tháng t−1 (tức trễ thêm 1 tháng) và ghi rõ vào cột data_note.
"""
import argparse
import json
import logging
import sys

import joblib
import pandas as pd

from mekong.api.schemas import FORECAST_COLUMNS
from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.frozen import check as frozen_check
from mekong.forecasting.preprocess import select_features
from mekong.forecasting.select import predict_frame

log = logging.getLogger("forecasting.predict")
FALLBACK_PREFIX = ("oni_", "dmi_", "q_")   # chỉ cho phép lùi tháng với dữ liệu ngoài công bố chậm


def month_rows(cfg, month, allow_fallback=False):
    """13 dòng đặc trưng của tháng phát hành; trả (rows, data_note)."""
    full = pd.read_csv(get_path(cfg, "processed") / "dataset_monthly_full.csv", parse_dates=["date"])
    t = pd.Timestamp(f"{month}-01")
    rows = full[full["date"] == t].sort_values("station").reset_index(drop=True)
    if len(rows) != len(cfg["stations"]):
        raise ValueError(f"{month}: có {len(rows)}/{len(cfg['stations'])} trạm -> chạy make fetch build")
    X = select_features(rows, cfg["forecasting"])
    missing = X.columns[X.isna().any()].tolist()
    note = ""
    if missing and allow_fallback and all(c.startswith(FALLBACK_PREFIX) for c in missing):
        prev = full[full["date"] == t - pd.DateOffset(months=1)].sort_values("station").reset_index(drop=True)
        rows[missing] = rows[missing].fillna(prev[missing])
        note = f"lùi 1 tháng cho {missing}"
        missing = select_features(rows, cfg["forecasting"]).columns[
            select_features(rows, cfg["forecasting"]).isna().any()].tolist()
    if missing:
        raise ValueError(f"{month}: thiếu đặc trưng {missing}. Không điền giá trị giả; "
                         "dùng tháng gần nhất đủ dữ liệu hoặc --allow-lag-fallback")
    return rows, note


def forecast_month(cfg, month, allow_fallback=False):
    errors = frozen_check(cfg)
    if errors:
        raise RuntimeError(f"mô hình không khớp FROZEN.sha256: {errors}")
    fc, md = cfg["forecasting"], get_path(cfg, "models")
    rows, note = month_rows(cfg, month, allow_fallback)
    out = []
    for h in fc["horizons"]:
        meta = json.loads((md / f"metadata_h{h}.json").read_text(encoding="utf-8"))
        cls_path = md / f"drought_cls_h{h}.joblib"
        clf = joblib.load(cls_path) if cls_path.exists() else None
        reg = joblib.load(md / f"drought_reg_h{h}.joblib")
        residuals = json.loads((md / f"residuals_h{h}.json").read_text())
        p = predict_frame(cfg, h, rows, meta, clf, reg, residuals).assign(
            run_month=month, horizon=h, model_version=meta["model_version"], data_note=note,
            target_month=(pd.Timestamp(f"{month}-01") + pd.DateOffset(months=h)).strftime("%Y-%m"))
        out.append(p[FORECAST_COLUMNS + ["data_note"]])
    return pd.concat(out, ignore_index=True)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--month", required=True, help="YYYY-MM")
    ap.add_argument("--allow-lag-fallback", action="store_true")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    setup_logging("predict", cfg)
    try:
        res = forecast_month(cfg, args.month, args.allow_lag_fallback)
    except (ValueError, RuntimeError) as e:
        log.error("%s", e)
        sys.exit(1)
    path = get_path(cfg, "processed") / f"forecast_{args.month}.csv"
    res.round(5).to_csv(path, index=False)   # tổng xác suất lệch 1 tối đa ~1e-5 do làm tròn
    log.info("đã ghi %s (%d dòng)%s", path, len(res), f" · {res['data_note'].iloc[0]}" if res["data_note"].iloc[0] else "")


if __name__ == "__main__":
    main()
```

**`explain.py` – SHAP của đầu hồi quy:** ensemble là trung bình Ridge và HGB nên SHAP = trung bình SHAP từng mô hình (`LinearExplainer` cho Ridge, `TreeExplainer` cho HGB); cột của bộ linear là tập con của bộ tree, cột thiếu nhận 0. Gộp one-hot trạm thành `station`, gộp biến trễ thành `<tên> (trễ)`. Cảnh báo khi `station`/`coastal` vào top 3 (mô hình "nhớ vị trí").

**Cài thêm:** `pip install "shap>=0.46" matplotlib`

**File mới `src/mekong/forecasting/explain.py`:**

```python
"""SHAP của ĐẦU HỒI QUY (Ridge + HGB): đóng góp của từng đặc trưng vào SPEI-3 dự báo (UI đồ thị 3).

Chạy:  python -m mekong.forecasting.explain       biểu đồ tổng thể + top 15 trên OOF val
API:   explain_rows(cfg, h, X) -> (base, DataFrame SHAP theo cột sau biến đổi, đã gộp one-hot trạm)
Ensemble là trung bình của 2 mô hình nên SHAP = trung bình SHAP của Ridge (LinearExplainer) và HGB (TreeExplainer).
"""
import argparse
import re

import joblib
import numpy as np
import pandas as pd
import shap

from mekong.config import get_path, load_config


def _explain_one(pipe, X):
    Xt = pipe[:-1].transform(X)
    model = pipe[-1]
    if hasattr(model, "coef_"):
        ex = shap.LinearExplainer(model, shap.maskers.Independent(Xt, max_samples=200))
    else:
        ex = shap.TreeExplainer(model)
    return float(np.ravel(ex.expected_value)[0]), pd.DataFrame(ex.shap_values(Xt), columns=Xt.columns, index=X.index)


def group_name(col):
    """'station_BT' -> 'station'; 'spei3_lag2' -> 'spei3 (trễ)'; còn lại giữ nguyên."""
    if col.startswith("station_"):
        return "station"
    return re.sub(r"_lag\d+$", " (trễ)", col)


def explain_rows(cfg, h, X, group=True):
    reg = joblib.load(get_path(cfg, "models") / f"drought_reg_h{h}.joblib")
    parts = [_explain_one(p, X) for p in reg.fitted_]
    base = float(np.mean([b for b, _ in parts]))
    cols = parts[0][1].columns.union(parts[1][1].columns)      # bộ linear (73) ⊂ bộ tree (91)
    sv = sum(v.reindex(columns=cols, fill_value=0.0) for _, v in parts) / len(parts)
    if group:
        sv = sv.T.groupby(group_name).sum().T
    return base, sv


def main(argv=None):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    from mekong.forecasting.preprocess import load_model_input, select_features, split_frames
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    fc, rep, fig = cfg["forecasting"], get_path(cfg, "reports"), get_path(cfg, "figures", mkdir=True)
    for h in fc["horizons"]:
        val = split_frames(load_model_input(cfg, h))["val"]
        _, sv = explain_rows(cfg, h, select_features(val, fc))
        top = sv.abs().mean().sort_values(ascending=False).head(15)
        top.to_csv(rep / f"shap_top15_h{h}.csv", header=["mean_abs_shap"])
        if any(c in ("station", "coastal") for c in top.index[:3]):
            print(f"h{h}: CẢNH BÁO 'station'/'coastal' trong top 3 SHAP -> mô hình đang nhớ vị trí")
        top[::-1].plot.barh(figsize=(6, 5), title=f"|SHAP| trung bình, h{h}")
        plt.tight_layout()
        plt.savefig(fig / f"shap_top15_h{h}.png", dpi=150)
        plt.close()
        print(f"h{h}: top 5 {list(top.index[:5])}")


if __name__ == "__main__":
    main()
```

**Lệnh:**

```bash
make predict MONTH=2025-09   # 39 dòng
make explain                 # reports/shap_top15_h*.csv, reports/figures/shap_top15_h*.png
```

**Kiểm tra:** 39 dòng; `p_drought + p_normal + p_wet = 1`; `q10 ≤ spei_pred ≤ q90` ở ≥ 95% dòng; `--month 2022-03` trùng `test_pred_h*.csv` của cùng tháng (cùng mô hình, cùng hàm).

**Kết quả chạy thử** (bản giả lập: mô hình học trên train; tháng phát hành 2025-09, đích 10–12/2025 nằm ngoài test):

```text
forecast_2025-09.csv: 39 dòng; max |p_drought + p_normal + p_wet − 1| = 1e-05 (làm tròn 5 chữ số); q10 ≤ spei_pred ≤ q90: 100% dòng
station  horizon target_month  spei_pred      q10     q90  p_drought  p_normal   p_wet  cls
     BT        1      2025-10    0.15199 -0.58662 0.94060    0.00736   0.89159 0.10106    1
     BT        2      2025-11    0.70117 -0.38833 1.73667    0.01603   0.61325 0.37073    2
     BT        3      2025-12    0.31527 -0.63914 1.26933    0.05484   0.62306 0.32210    2
predict --month 2020-03 so với test_pred cùng tháng: chênh SPEI và P(Hạn) lớn nhất 5e-06, lớp trùng 100%
Sửa 1 byte models/residuals_h1.json -> predict dừng: mô hình không khớp FROZEN.sha256: ['[ĐỔI] residuals_h1.json']
SHAP h1 (2024-02): base + tổng SHAP = SPEI dự báo, sai số lớn nhất 4e-06
  top |SHAP| h1: spei1 (trễ), spei1, sm_0_7 (trễ), spei3, oni (trễ)
  top |SHAP| h3: oni (trễ), sm_0_7 (trễ), spei1, dmi (trễ), station  -> ENSO chi phối h3, đúng kỳ vọng vật lý
```

Lưu ý dòng h2, h3: lớp = 2 (Ẩm) dù P(Ẩm) < P(BT). Lớp được quyết bằng xác suất gốc + bias Ẩm; xác suất in ra là bản đã hiệu chỉnh (h3) hoặc từ phân phối sai số (h2). Xem điểm 5 của mục 2.2.

## 2.7. Chỉ số rủi ro mặn SRI (Chủ Nhật 08/11 – Thứ Hai 09/11)

**Giải thích đơn giản:** mặn lấn sâu khi (1) sông Mekong ít nước, (2) khô hạn tại chỗ, (3) gió chướng mạnh đẩy nước biển vào, (4) triều cường. SRI cộng bốn yếu tố đã chuẩn hóa theo trọng số FLOW 6.

```
SRI(trạm, t, h) = hệ_số_vùng × [ 0,4·(−z(q_TC_anom)) + 0,3·(−SPEI3 dự báo t+h)
                               + 0,2·z(gió chướng)  + 0,1·z(biên độ triều) ]
hệ_số_vùng = 1,0 ven biển | 0,5 nội đồng ;  SRI = 0 khi tháng đích thuộc 6–11
```

**Thuật toán (`salinity/sri.py`):**

1. **z:** trung bình, độ lệch chuẩn theo (trạm, tháng trong năm) trên các dòng `split == train` cho `q_TC_anom`, `easterly_wind`, `tide_amp_max`.
2. **Mỗi (trạm, t, h):** z lưu lượng và z gió lấy ở tháng **t** (không có dự báo); z triều ở tháng **t+h** (thiên văn, `tide_proxy` tính được cho tương lai); SPEI là `spei_pred` (vận hành) hoặc SPEI-3 quan trắc (bản `observed`).
3. **Ngưỡng mức** (`--thresholds`): dựng SRI cho OOF 2010–2021 bằng **SPEI dự báo OOF**, lấy p60 và p85 trên các ô mùa khô. Lý do: SPEI dự báo bị co về 0, ngưỡng tính trên SPEI quan trắc sẽ làm mức Cao hiếm hơn thực tế (PT3.7).
4. **Nguồn SPEI dự báo:** OOF (≤ 2021-09) → `test_pred` (2021-10 → 2025-09) → `forecast_*.csv` (từ 2025-10); trùng thì nguồn sau thắng.
5. **Xuất** `salinity_risk.csv` (dự báo) và `salinity_risk_observed.csv` (SPEI quan trắc, để tách sai số của mô hình hạn khỏi sai số của SRI). Cột = `schemas.SALINITY_COLUMNS`.
6. **Gộp 6 tỉnh/thành 2025:** làm ở UI/API bằng **max** SRI của trạm thành viên (Sprint 4, UI-2).

**Kiểm tra định tính C4 (bắt buộc, FLOW 6):** bản `observed`, h1, BT, TV, ST, BL, CM, tháng đích 2–4 của 2016 và 2020 → 30 ô; **đạt khi ≥ 24 ô Cao**. Trượt: `--check-c4` in 4 thành phần của từng ô trượt; chỉ chỉnh trọng số khi có lý do vật lý, ghi trọng số cũ/mới, tối đa 2 vòng. **Không chỉnh theo 2024** (độc lập, chỉ báo cáo tỉ lệ Cao).

**File mới `src/mekong/salinity/sri.py`:**

```python
"""Chỉ số rủi ro mặn SRI theo luật (FLOW mục 6), cùng công thức với website_ui/src/api/sri.js.

SRI(trạm, t, h) = hệ_số_vùng × [0,4·(−z lưu lượng TC) + 0,3·(−SPEI3 dự báo t+h) + 0,2·z gió chướng + 0,1·z triều]
hệ_số_vùng = 1,0 ven biển | 0,5 nội đồng ; SRI = 0 khi tháng đích thuộc 6–11.
  z lưu lượng, z gió: lấy ở tháng phát hành t (không có dự báo); z triều: ở tháng đích t+h (thiên văn).
  z học trên các dòng split == 'train' theo (trạm, tháng trong năm).
Mức: Thấp < p60 ≤ Trung bình < p85 ≤ Cao, phân vị tính trên SRI mùa khô dựng từ SPEI dự báo OOF.

Chạy:  python -m mekong.salinity.sri --thresholds      ghi models/sri_thresholds.json (trước khi đóng băng)
       python -m mekong.salinity.sri                   ghi salinity_risk.csv + salinity_risk_observed.csv
       python -m mekong.salinity.sri --check-c4        kiểm định tính 2016/2020 + báo cáo 2024
"""
import argparse
import glob
import json
import sys

import numpy as np
import pandas as pd

from mekong.config import get_path, load_config, setup_logging
from mekong.features.external import tide_proxy

WEIGHTS = {"flow": 0.4, "drought": 0.3, "wind": 0.2, "tide": 0.1}
COASTAL_C4 = ["BT", "TV", "ST", "BL", "CM"]
WET = range(6, 12)


def load_full(cfg):
    return pd.read_csv(get_path(cfg, "processed") / "dataset_monthly_full.csv", parse_dates=["date"])


def z_stats(full):
    """Trung bình, độ lệch chuẩn theo (trạm, tháng) trên train cho lưu lượng TC, gió chướng, triều."""
    tr = full[full["split"] == "train"]
    g = tr.groupby([tr["station"], tr["date"].dt.month.rename("m")])
    return {c: g[c].agg(["mean", "std"]) for c in ("q_TC_anom", "easterly_wind", "tide_amp_max")}


def _z(stats, col, stations, months, values):
    st = stats[col].reindex(pd.MultiIndex.from_arrays([stations, months]))
    return (np.asarray(values) - st["mean"].to_numpy()) / st["std"].to_numpy()


def compute(cfg, preds, full=None, stats=None):
    """preds: DataFrame [run_month (Timestamp), station, horizon, spei] -> bảng SRI đủ 4 thành phần."""
    full = load_full(cfg) if full is None else full
    stats = z_stats(full) if stats is None else stats
    coastal = {s["id"]: s["zone"] == "coastal" for s in cfg["stations"]}
    base = full[["date", "station", "q_TC_anom", "easterly_wind"]].rename(columns={"date": "run_month"})
    d = preds.merge(base, on=["run_month", "station"], how="left")
    d["target"] = [r + pd.DateOffset(months=int(h)) for r, h in zip(d["run_month"], d["horizon"])]
    tide = tide_proxy(pd.DatetimeIndex(d["target"].unique()).sort_values())["tide_amp_max"]
    d["tide_amp_max"] = tide.reindex(d["target"]).to_numpy()
    m_run, m_tgt = d["run_month"].dt.month, d["target"].dt.month
    z_flow = _z(stats, "q_TC_anom", d["station"], m_run, d["q_TC_anom"])
    z_wind = _z(stats, "easterly_wind", d["station"], m_run, d["easterly_wind"])
    z_tide = _z(stats, "tide_amp_max", d["station"], m_tgt, d["tide_amp_max"])
    d["factor"] = np.where(d["station"].map(coastal), 1.0, 0.5)
    d["dry"] = ~m_tgt.isin(WET)
    k = d["factor"] * d["dry"]
    d["flow"] = k * WEIGHTS["flow"] * -z_flow
    d["drought"] = k * WEIGHTS["drought"] * -d["spei"]
    d["wind"] = k * WEIGHTS["wind"] * z_wind
    d["tide"] = k * WEIGHTS["tide"] * z_tide
    d["sri"] = d[["flow", "drought", "wind", "tide"]].sum(axis=1)
    return d


def assign_level(d, th):
    lvl = np.where(d["sri"] >= th["p85"], "high", np.where(d["sri"] >= th["p60"], "medium", "low"))
    return np.where(d["dry"], lvl, "low")


def to_output(d, th):
    out = d.assign(level=assign_level(d, th),
                   run_month=d["run_month"].dt.strftime("%Y-%m"), target_month=d["target"].dt.strftime("%Y-%m"))
    cols = ["run_month", "station", "horizon", "target_month", "sri", "flow", "drought", "wind", "tide",
            "factor", "dry", "level"]
    return out[cols].round(4)


def predicted_spei(cfg):
    """SPEI-3 dự báo: OOF 2010–2021 (train.py) + tháng đệm 2021 và test (select.py) + forecast_*.csv."""
    proc, parts = get_path(cfg, "processed"), []
    for h in cfg["forecasting"]["horizons"]:
        for name in (f"oof_h{h}.csv", f"test_pred_h{h}.csv"):
            if (proc / name).exists():
                f = pd.read_csv(proc / name, parse_dates=["date"])
                parts.append(pd.DataFrame({"run_month": f["date"], "station": f["station"], "horizon": h,
                                           "spei": f["spei_pred"], "src": name.split("_h")[0]}))
    for path in sorted(glob.glob(str(proc / "forecast_*.csv"))):
        f = pd.read_csv(path)
        parts.append(pd.DataFrame({"run_month": pd.to_datetime(f["run_month"]), "station": f["station"],
                                   "horizon": f["horizon"], "spei": f["spei_pred"], "src": "forecast"}))
    d = pd.concat(parts, ignore_index=True)
    # cùng (tháng, trạm, h): forecast > test_pred > oof
    rank = d["src"].map({"oof": 0, "test_pred": 1, "forecast": 2})
    return d.assign(r=rank).sort_values("r").drop_duplicates(["run_month", "station", "horizon"], keep="last")


def observed_spei(cfg, full):
    rows = []
    for h in cfg["features"]["horizons"]:
        rows.append(full[["date", "station", f"target_spei3_h{h}"]].dropna().set_axis(
            ["run_month", "station", "spei"], axis=1).assign(horizon=h))
    return pd.concat(rows, ignore_index=True)


def thresholds_from_oof(cfg, full, stats):
    oof = predicted_spei(cfg)
    oof = oof[oof["src"] == "oof"]
    d = compute(cfg, oof, full, stats)
    dry = d.loc[d["dry"], "sri"]
    th = {"p60": float(dry.quantile(0.60)), "p85": float(dry.quantile(0.85)), "n_cells": int(len(dry)),
          "source": "SRI mùa khô dựng từ SPEI dự báo OOF 2010–2021"}
    return th


def check_c4(obs):
    """≥ 24/30 ô Cao: h1, 5 tỉnh ven biển, tháng đích 2–4 của 2016 và 2020. 2024 chỉ báo cáo."""
    def cells(years):
        months = [f"{y}-{m:02d}" for y in years for m in (2, 3, 4)]
        return obs[(obs["horizon"] == 1) & obs["station"].isin(COASTAL_C4) & obs["target_month"].isin(months)]
    c = cells([2016, 2020])
    ind = cells([2024])
    return {"n_cells": len(c), "n_high": int((c["level"] == "high").sum()),
            "passed": bool(len(c) == 30 and (c["level"] == "high").sum() >= 24),
            "rate_2024_independent": float((ind["level"] == "high").mean()) if len(ind) else None,
            "failed_cells": c[c["level"] != "high"][["station", "target_month", "sri", "flow", "drought",
                                                    "wind", "tide", "level"]].to_dict("records")}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--thresholds", action="store_true")
    ap.add_argument("--check-c4", action="store_true")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    log = setup_logging("sri", cfg)
    full = load_full(cfg)
    stats = z_stats(full)
    md, proc = get_path(cfg, "models"), get_path(cfg, "processed")
    if args.thresholds:
        th = thresholds_from_oof(cfg, full, stats)
        (md / "sri_thresholds.json").write_text(json.dumps(th, ensure_ascii=False, indent=2))
        log.info("ngưỡng SRI: p60 = %.3f, p85 = %.3f (%d ô mùa khô)", th["p60"], th["p85"], th["n_cells"])
        return
    th = json.loads((md / "sri_thresholds.json").read_text())
    obs = to_output(compute(cfg, observed_spei(cfg, full), full, stats), th)
    if args.check_c4:
        res = check_c4(obs)
        print(json.dumps({k: v for k, v in res.items() if k != "failed_cells"}, ensure_ascii=False))
        for row in res["failed_cells"]:
            print("  trượt:", row)
        sys.exit(0 if res["passed"] else 1)
    pred = to_output(compute(cfg, predicted_spei(cfg), full, stats), th)
    pred.to_csv(proc / "salinity_risk.csv", index=False)
    obs.to_csv(proc / "salinity_risk_observed.csv", index=False)
    cov = pred[pred["run_month"] >= "2019-01"]
    log.info("salinity_risk.csv: %d dòng, %d tháng từ 2019, NaN %d", len(pred), cov["run_month"].nunique(),
             int(pred["sri"].isna().sum()))


if __name__ == "__main__":
    main()
```

**Lệnh:**

```bash
make sri-thresholds   # (đã chạy ở 2.5, trước khi đóng băng)
make sri
PYTHONPATH=src .venv/bin/python -m mekong.salinity.sri --check-c4
```

**Kết quả chạy thử (ngưỡng từ OOF, SRI quan trắc; không dùng test):**

```text
ngưỡng SRI: p60 = 0.115, p85 = 0.459 (2002 ô mùa khô OOF 2010–2021)
tỉ lệ mức trong mùa khô: dự báo  Thấp 57,4% · TB 22,6% · Cao 20,1%
                         quan trắc Thấp 57,8% · TB 22,5% · Cao 19,7%   (ngưỡng trên SPEI dự báo không làm lệch tỉ lệ)
SRI = 0 ở mọi ô mùa mưa: đúng ; NaN: 0
--check-c4: {"n_cells": 30, "n_high": 29, "passed": true, "rate_2024_independent": 1.0}
  trượt: BL 2016-02 sri 0,421 (flow 0,205 · drought 0,187 · wind 0,063 · tide −0,034) -> mức TB, sát ngưỡng Cao 0,459
```

**C4 đạt 29/30 ô Cao** (yêu cầu ≥ 24); mùa khô 2024 (độc lập, không dùng để chỉnh): 15/15 ô Cao. Không cần chỉnh trọng số.

**Xử lý nhãn mặn (`salinity/labels.py`):** bỏ dòng không có ‰ → khử trùng (cùng trạm đo, cùng ngày, ưu tiên SIWRR) → gộp (tỉnh, tháng) lấy **max** → ghép với SRI quan trắc h1 → bảng chéo; ≥ 60 nhãn thêm weighted kappa; ≥ 150 nhãn thêm ROC-AUC cho P(mặn > 4‰), tách riêng 2024–2026 làm tập độc lập (FLOW 6).

**File mới `src/mekong/salinity/labels.py`:**

```python
"""Xử lý nhãn mặn thu thập tay và đối chiếu với mức SRI (FLOW mục 6, bảng kiểm nghiệm).

Chạy:  python -m mekong.salinity.labels
Bước: bỏ dòng không có ‰ -> khử trùng (cùng trạm đo, cùng ngày; ưu tiên SIWRR) -> gộp (tỉnh, tháng) lấy MAX
      -> ghép với salinity_risk_observed.csv (h1, tháng đích = tháng đo)
      -> < 60 nhãn: chỉ bảng chéo; ≥ 60: thêm weighted kappa; ≥ 150: ROC-AUC cho P(mặn > 4‰),
         leave-one-season-out (mỗi mùa khô là một nhóm). Mùa khô 2024 và 2025–2026 chỉ để kiểm tra.
Đầu ra: reports/salinity_label_check.json
"""
import argparse
import json

import numpy as np
import pandas as pd
from sklearn.metrics import cohen_kappa_score, roc_auc_score

from mekong.config import get_path, load_config

LEVEL_RANK = {"low": 0, "medium": 1, "high": 2}


def observed_level(ppt):
    """Mức quan sát theo ‰ (tạm dùng ngưỡng lúa 2‰ và 4‰; ghi rõ trong báo cáo)."""
    return np.select([ppt >= 4, ppt >= 2], [2, 1], default=0)


def dry_season_of(dates):
    """Mùa khô tháng 12 năm y−1 đến tháng 5 năm y được gán nhãn 'y'."""
    return np.where(dates.dt.month == 12, dates.dt.year + 1, dates.dt.year)


def load_labels(cfg):
    lab = pd.read_csv(get_path(cfg, "external") / "salinity_observations_template.csv", parse_dates=["date"])
    lab = lab.dropna(subset=["salinity_max_ppt", "province_id"])
    lab["date"] = pd.to_datetime(lab["date"])          # file rỗng thì cột không có kiểu ngày
    lab = lab.assign(pri=~lab["source"].fillna("").str.contains("SIWRR", case=False))
    lab = lab.sort_values("pri").drop_duplicates(["station_salinity", "date"]).drop(columns="pri")
    lab["target_month"] = lab["date"].dt.strftime("%Y-%m")
    return (lab.groupby(["province_id", "target_month"], as_index=False)["salinity_max_ppt"].max()
            .rename(columns={"province_id": "station"}))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    lab = load_labels(cfg)
    obs = pd.read_csv(get_path(cfg, "processed") / "salinity_risk_observed.csv")
    d = lab.merge(obs[obs["horizon"] == 1], on=["station", "target_month"], how="inner")
    out = {"n_labels": int(len(d))}
    if len(d):
        d["obs_level"] = observed_level(d["salinity_max_ppt"])
        d["sri_level"] = d["level"].map(LEVEL_RANK)
        out["crosstab"] = pd.crosstab(d["sri_level"], d["obs_level"]).to_dict()
    if len(d) >= 60:
        out["weighted_kappa"] = float(cohen_kappa_score(d["obs_level"], d["sri_level"], weights="linear"))
    if len(d) >= 150:
        y = (d["salinity_max_ppt"] > 4).astype(int)
        seasons = dry_season_of(pd.to_datetime(d["target_month"]))
        dev = ~np.isin(seasons, [2024, 2025, 2026])
        out["roc_auc_sri_dev"] = float(roc_auc_score(y[dev], d.loc[dev, "sri"]))
        out["roc_auc_sri_independent_2024_2026"] = (float(roc_auc_score(y[~dev], d.loc[~dev, "sri"]))
                                                   if y[~dev].nunique() == 2 else None)
        out["note"] = "SRI là luật, không học tham số -> AUC trên SRI không cần LOSO; LOSO dùng cho M7"
    path = get_path(cfg, "reports", mkdir=True) / "salinity_label_check.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=2, default=str))
    print(json.dumps(out, ensure_ascii=False, indent=2, default=str))


if __name__ == "__main__":
    main()
```

## 2.8. Thu thập song song và báo cáo

- Mỗi ngày 1 giờ thu thập. **Cuối sprint: tài liệu ≥ 35, nhãn ≥ 60** (`make` lệnh `python -m mekong.rag.corpus_status`).
- `docs/sprint2_report.md`: bảng CV (2.2), kết quả test E1a–E1g kèm CI, quyết định mô hình, C4.

# 4. Nghiệm thu Sprint 2

| # | Hạng mục | Cách kiểm | Đạt khi |
|---|----------|-----------|---------|
| N1 | CV | `week4_cv_results.csv` | 3 horizon × 21 cấu hình; có `train_minus_cv` |
| N2 | OOF | `oof_h*.csv` | Không dòng nào ≥ 2022-01 |
| N3 | Chọn mô hình | `week4_selection.csv` | 3 dòng, có bias, recall OOF, độ phủ |
| N4 | Hiệu chỉnh | `week4_calibration.csv`, `week4_reliability_h*.csv` | RPSS OOF > 0 ở cả 3 horizon sau 2.2b |
| N5 | **Test một lần** | JSON + `TEST_RUN.lock` | Đủ 3 horizon, CI, 7 tiêu chí |
| N6 | **E1a, E1b** | JSON | BA h1 ≥ 0,60; recall Hạn h1 ≥ 0,60 |
| N7 | E1c–E1g | JSON | Báo cáo trung thực ✓/✗ |
| N8 | Đóng băng | `make check-model` | FROZEN OK; tag `model-v1` |
| N9 | Dự báo vận hành | `forecast_2025-09.csv` | 39 dòng; xác suất cộng bằng 1 |
| N10 | SRI | `salinity_risk.csv` | 13 trạm × mọi tháng từ 2019 × 3 horizon, không NaN |
| N11 | **C4** | `--check-c4` | ≥ 24/30 ô Cao |
| N12 | Số test | `make test` | ≥ 30 pass (thêm `test_models.py` ở dưới) |
| N13 | Thu thập | `corpus_status` | tài liệu ≥ 35; nhãn ≥ 60 |

**Must để sang Sprint 3:** N5, N6, N8, N9, N10, N11. N10/N11 được trượt sang 10–11/11, **N5, N6, N8, N9 thì không** (dự báo live ngày 10/11 phụ thuộc vào chúng).

**File mới `tests/test_models.py`** (tự bỏ qua khi chưa có mô hình đóng băng):

```python
import numpy as np
import pytest

from mekong.config import get_path, load_config
from mekong.forecasting.models import decide, residual_probs, tune_bias

CFG = load_config()
FROZEN = get_path(CFG, "models") / "FROZEN.sha256"


def test_residual_probs_sum_to_one():
    p = residual_probs(np.array([-1.5, 0.0, 1.5]), np.array(["dry", "wet", "dry"]),
                       {"dry": np.linspace(-1, 1, 101), "wet": np.linspace(-1, 1, 101)}, (-1, 1))
    assert np.allclose(p.sum(axis=1), 1) and p[0, 0] > p[1, 0] and p[2, 2] > p[1, 2]


def test_bias_zero_is_argmax():
    prob = np.array([[0.5, 0.3, 0.2], [0.1, 0.6, 0.3], [0.2, 0.3, 0.5]])
    assert decide(prob, (0.0, 0.0)).tolist() == [0, 1, 2]


def test_tune_bias_reaches_recall_target():
    rng = np.random.default_rng(0)
    y = rng.integers(0, 3, 600)
    prob = np.full((600, 3), 0.2) + 0.4 * np.eye(3)[y] * (rng.random(600) < 0.5)[:, None]
    prob /= prob.sum(axis=1, keepdims=True)
    bias, ok = tune_bias(y, prob)
    assert ok and ((decide(prob, bias) == 0) & (y == 0)).sum() / (y == 0).sum() >= 0.6


@pytest.mark.skipif(not FROZEN.exists(), reason="chưa đóng băng mô hình")
def test_forecast_one_month():
    from mekong.forecasting.predict import forecast_month
    df = forecast_month(CFG, "2024-02")
    assert len(df) == 39
    assert np.allclose(df[["p_drought", "p_normal", "p_wet"]].sum(axis=1), 1)
    assert ((df["q10"] <= df["spei_pred"]) & (df["spei_pred"] <= df["q90"])).mean() >= 0.95
```

```text
[ ] make check-raw thoát 0      [ ] make check-model: FROZEN OK     [ ] make test pass
[ ] N1–N13 đạt, hoặc ghi phương án dự phòng đã chọn
[ ] Tài liệu RAG: … / 60         [ ] Nhãn mặn: … / 100
[ ] docs/sprint2_report.md       [ ] tag model-v1     [ ] merge vào main
```

# 5. Phần nâng cao (phải xong trước 06/11, trước khi chạy test)

Theo FLOW 9, mỗi mở rộng đi qua đúng quy trình CV; mở rộng làm **sau** khi đóng băng là `model-v2`.

| Nâng cao | FLOW | Hộp thời gian | Cách làm | Giữ lại khi |
|----------|------|---------------|----------|-------------|
| Hồi quy thứ tự cho 3 lớp | M3 | 2 giờ | thêm ứng viên `ordinal` (ví dụ `mord.LogisticAT`) vào `GRID` | BA CV không giảm |
| HGB ràng buộc đơn điệu | M4 | 2 giờ | `monotonic_cst`: +1 cho `spei*`, `sm_*`; −1 cho `oni_lag*` trong `HistGradientBoosting*` | train − CV < 0,10 |
| Gộp horizon | M5 | 3 giờ | xếp chồng 3 `model_input`, thêm cột `horizon` | BA h2, h3 không giảm |
| Giảm đặc trưng | — | 3 giờ | permutation importance trên fold; bỏ cột ≤ 0 ở ≥ 7/10 fold | BA CV không giảm khi bỏ ≥ 20% cột |
| Bỏ one-hot trạm | — | 1 giờ | đối chứng | tương đương thì dùng bản không trạm |
| Phân tích sự kiện 2016/2020/2024 | — | 2 giờ | bảng P(Hạn) h1–h3 theo tháng phát hành (OOF + test) | có bảng cho báo cáo |

**Không làm trong sprint:** SEAS5 (M1, cần tài khoản CDS, để v2), NGBoost/QRF (M2), học sâu (M10).

# 6. Rủi ro Sprint 2 và cầu dao

| Rủi ro | Dấu hiệu | Hành động |
|--------|----------|-----------|
| Không ứng viên nào vượt baseline | BA CV ≈ tuyến tính đầy đủ / ARX | Vẫn chọn theo quy tắc; báo cáo "tín hiệu chủ yếu từ quán tính và ENSO" |
| Mọi cấu hình bị cổng overfit loại | `choose` báo lỗi | Thêm cấu hình chặt hơn (C = 0,001; leaf = 120) vào `GRID` **trước** khi chạy test, ghi lại |
| Huấn luyện quá lâu | > 1 giờ | Bỏ `max_depth = 4` khỏi `logit_hgb` |
| h2 trượt | CV < 0,55 | Mục 2.3 |
| C4 trượt | < 24/30 | `--check-c4`; tối đa 2 vòng chỉnh có lý do; vẫn trượt thì báo cáo và vẫn deploy |
| Trễ | 08/11 chưa đóng băng | Dời SRI sang Sprint 3; ưu tiên đóng băng để kịp dự báo live 10/11 |

# 7. Bàn giao sang Sprint 3

- `models/` đã đóng băng + `predict.py` chạy cho mọi tháng đủ dữ liệu.
- `salinity_risk.csv`, `salinity_risk_observed.csv`, `sri_thresholds.json`.
- `week4_test_results.json` (cho `/metrics`), `oof_h*.csv`, `test_pred_h*.csv`.
- Tài liệu ≥ 35, nhãn ≥ 60.
