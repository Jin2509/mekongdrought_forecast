---
title: "SPRINT 1: Dữ liệu sạch, tiền xử lý và baseline"
subtitle: "27/10/2026 – 02/11/2026 · Nhánh week3-preprocess · Khối 1–6 của FLOW_DU_AN.md · bản có code, cập nhật 29/10/2026"
---

# 0. Cách đọc file này

File này là **kế hoạch thực thi có code đầy đủ** cho Sprint 1. Mọi khối code trong mục 3 đã được **chạy thử trên một bản sao cách ly** của project (cùng `dataset_monthly_ml.csv`, cùng `config.yaml` + các dòng thêm ở bước 1.2). Project thật **chưa bị sửa**: bạn đọc, kiểm tra, rồi tự quyết định chép vào repo.

| Ký hiệu | Nghĩa |
|---|---|
| **Mục tiêu / Đầu vào / Lệnh / Đầu ra / Kiểm tra** | Đúng khuôn "mỗi khối có đầu vào, lệnh chạy, đầu ra và phép kiểm tra" của FLOW mục 0 |
| **Kết quả chạy thử** | Số thật đo trên bản sao ngày 29/10 (chỉ train/val/CV; **không chạm tập test**) |
| **File mới** / **Sửa file** | File cần tạo mới / đoạn cần thêm vào file đã có |

## 0.1. Bản đồ 4 sprint

| Sprint | Ngày | Khối FLOW | Đầu ra cuối sprint |
|--------|------|-----------|--------------------|
| **1** (file này) | 27/10 – 02/11 | 1–6 + kiểm nghiệm K1–K13 | `model_input_h*.csv`, `week3_baselines.csv`, `PREREGISTRATION.md`, tag `prereg-v1` |
| 2 | 03/11 – 09/11 | 7–8 | `week4_test_results.json`, `models/FROZEN.sha256`, tag `model-v1`, `salinity_risk.csv` |
| 3 | 10/11 – 16/11 | 9–10, dự báo live, API | `forecast_2026-10.csv`, `rules.yaml`, chỉ mục RAG, `week6_rag_eval.csv`, API local |
| 4 | 17/11 – 23/11 | 11–15 | PostgreSQL + API + Web qua `docker compose`, URL HTTPS, job tháng, `forward_verification.json`, scorecard |

**Nguyên tắc xuyên suốt:** mỗi sprint kết thúc bằng một thứ chạy được và commit được. Khối sau chỉ chạy khi khối trước qua kiểm tra (FLOW mục 0).

# 1. Đối chiếu với FLOW_DU_AN.md

FLOW (cập nhật 29/10) là yêu cầu gốc. Bảng dưới cho biết mỗi yêu cầu của khối 1–6 được hiện thực ở đâu, và chỗ nào file sprint cũ đã được **sửa cho khớp FLOW**.

| Yêu cầu FLOW | Hiện thực ở | Thay đổi so với sprint cũ |
|---|---|---|
| Khối 1–4 xong, đã kiểm nghiệm | `make fetch external validate freeze-raw build` (đã có) | Không đổi |
| Mục 2: K1–K13 chạy sau **mỗi** lần `make build`, một dòng FAIL là dừng | **Mới:** `quality/dataset_checks.py`, target `make check-dataset` (bước 1.3) | Sprint cũ không có code kiểm K3–K12 |
| 3.1 bước 1: chặn test ở `test_end = 2025-09-01` | `config.yaml` + `preprocess.load_ml` (bước 1.2, 1.4) | Như cũ, nay có code |
| 3.1 bước 2: giữ 77 đặc trưng | `preprocess.feature_columns` | Như cũ |
| 3.1 bước 3: biến đổi chỉ học trên train; bộ linear bỏ một vế cặp tương quan > 0,9 | `transformers.py` + `build_preprocessor` trong Pipeline | Như cũ |
| 3.1 bước 4: 9 fold 2010–2018 **+ val làm fold thứ 10** | `time_series_folds(..., include_val=True)`, khóa `cv_include_val` | **Mới**: sprint cũ chỉ có 9 fold |
| 3.2: Climatology, Persistence, Damped persistence, ARX | `baseline.py` (+ Climatology xác suất và Tuyến tính đầy đủ) | Chấm trên **CV 10 fold**, không chỉ val |
| 4.2: BA, recall Hạn, RPSS, skill RMSE, độ phủ q10–q90 | `evaluate.py` | Thêm `rps/rpss`, `paired_bootstrap`, `interval_coverage`, `overfit_flag` |
| 5.2: bootstrap theo **tháng**, so sánh **theo cặp**, theo nhóm mùa/vùng/trạm | `bootstrap_ci`, `paired_bootstrap`, `by_group` | Như cũ, nay có test |
| 3.4 bước 2: `PREREGISTRATION.md` + tag `prereg-v1` | Bước 1.6, **toàn văn** | Tiêu chí E1 viết lại đúng FLOW 4.2 (xem dưới) |
| 10: tuần 3 bắt đầu thu tài liệu RAG và nhãn mặn | `rag/corpus_status.py` (bước 1.7) | Mục tiêu theo FLOW 7.3: **≥ 60 tài liệu** |

**Tiêu chí E1 đã sửa theo FLOW 4.2** (sprint cũ ghi "BA h2 ≥ 0,60 là mục tiêu cao" và dùng damped persistence cho h2; FLOW cam kết BA h2 ≥ 0,60 và so skill RMSE với **Persistence**). Bản đăng ký ở bước 1.6 dùng đúng 7 tiêu chí E1a–E1g của FLOW.

# 2. Vấn đề tồn đọng cần xử lý trong sprint này

| Mã | Vấn đề | Vì sao quan trọng | Xử lý ở bước |
|----|--------|-------------------|--------------|
| PT5 | Các sửa lỗi ngày 27–29/10 (`.gitignore`, config, `aggregate.py`, `open_meteo.py`, `freeze.py`, 2 test) **chưa commit** | Mất máy là mất công | 1.1 |
| R6 | 104 file `*_soil_era5_*` không dùng | Kiểm tra manifest dễ nhầm | 1.1 |
| R7 | Có cả `package-lock.json` và `pnpm-lock.yaml` | Build Docker và local lệch nhau | 1.1 |
| M3, G3 (report_29) | Chưa có snapshot; `assign_split` không có cận trên cho test | Crawl thêm làm test tự phình ra | 1.2 |
| G4 (report_29) | `Makefile` khai báo `.PHONY: preprocess baseline` nhưng chưa có target | `make preprocess` báo lỗi | 1.4, Phụ lục A |
| M7 | Code A4–A10 chỉ có trong lịch sử git, bị chép trùng | Dễ chép nhầm bản nháp | 1.4 (code ở đây là bản đã chạy được) |
| PT3.8, PT3.2 | Mốc climatology yếu; h1 đã biết 2/3 nhãn | Vượt mốc yếu không chứng minh gì | 1.5 (thêm damped persistence, ARX, đo trên CV) |
| M5 | "Đúng > 60%" dễ hiểu nhầm là accuracy | Accuracy 60% kém hơn đoán hằng số | 1.6 (đăng ký BA, FLOW 4.1) |
| K1, K2 | 0 tài liệu RAG, 0 nhãn mặn | Việc tốn thời gian thật nhất | 1.7 |

# 3. Triển khai chi tiết

## 1.1. Dọn repo và commit (Thứ Ba 27/10, ~2 giờ)

**Mục tiêu:** cây làm việc sạch trước khi thêm code mới.

**Lệnh (theo thứ tự, đọc kết quả từng lệnh trước khi chạy lệnh sau):**

```bash
git status
# 1) một lockfile web: Dockerfile ở Sprint 4 dùng `npm ci`
git rm --cached website_ui/pnpm-lock.yaml website_ui/pnpm-workspace.yaml 2>/dev/null; rm -f website_ui/pnpm-*.yaml
# 2) file đất cũ không dùng: kiểm trước rồi mới chuyển
grep -rn "soil_era5" src/ || echo "không code nào dùng"
mkdir -p data/_archive && mv data/raw/*_soil_era5_* data/_archive/
# 3) phải xanh trước khi commit
make check-raw && make test          # 94 file, 0 đổi; 9 test pass
# 4) commit theo nhóm
git add .gitignore config.yaml src/mekong tests && git commit -m "Sửa lệch tháng, khối tải sau, freeze; thêm 2 test"
git add docs && git commit -m "Tài liệu: FLOW, roadmap tổng thể, 4 sprint"
git add website_ui/README.md && git commit -m "website_ui: README"
```

**Kiểm tra:** `git status` sạch; `ls website_ui/*lock*` chỉ còn `package-lock.json`; `make check-raw` thoát 0.

## 1.2. Snapshot, chặn tập test, kéo dữ liệu tới 2026-09 (Thứ Tư 28/10)

**Mục tiêu:** dữ liệu mới không được làm đổi dữ liệu cũ và không được lọt vào tập test.

**Vì sao làm trước mọi thứ khác:** `make build` và `make external` **ghi đè** `dataset_monthly_*.csv`, `oni.ascii.txt`, `dmi.had.long.data`, `discharge_daily.csv`. Không chụp trước thì không còn gì để so; không chặn `test_end` thì mọi tháng sau 2025-09 tự rơi vào `split = test` (vì `assign_split` không có cận trên).

**Thuật toán:**

1. `make check-raw` phải thoát 0.
2. `make snapshot`: chép 2 dataset + 3 file ngoài + `MANIFEST.sha256` vào `data/_snapshot_2025/`, ghi `SNAPSHOT.sha256`. Code từ chối ghi đè snapshot đã có.
3. Thêm `test_end` và `cv_include_val` vào `config.yaml` (đoạn dưới).
4. Đổi `period.end: 2025` → `auto`. `effective_end` tự cắt ở `min(31/12, hôm nay − 7 ngày)`.
5. `make fetch external validate build`.
6. **Tháng dở dang:** không cần xóa tay. `aggregate.monthly_station` đã bỏ tháng chưa đủ ngày ở cuối chuỗi (test `test_monthly_station_keeps_months_contiguous`). Chỉ cần **xác nhận** tháng cuối hoàn chỉnh là 2026-09 (dòng `N2` của bước 7).
7. `make compare-snapshot` chạy G1–G3:
   - **G1** ERA5 (15 cột gộp tháng, mọi tháng của snapshot): sai lệch tương đối < 1e-6; ngoài ngưỡng thì log tên cột + tháng.
   - **G2** dataset ML trong phạm vi `date ≤ test_end`: so **từng ô** với snapshot. Cột lệch chỉ được chấp nhận nếu là cột suy ra từ dữ liệu ngoài (`q_*`, `oni*`, `dmi*`) **và** G3 xác nhận dữ liệu ngoài đã bị hiệu chỉnh hồi tố. Ngược lại: thoát 1, **dừng**.
   - **G3** ONI/DMI/lưu lượng: đếm số giá trị cũ bị sửa; chỉ ghi nhận.
8. `make freeze-raw` (manifest v2), rồi `PYTHONPATH=src .venv/bin/python -m mekong.quality.dataset_checks --record` (mốc K11 mới).

**Sửa file `config.yaml`**, trong mục `forecasting:` (giữ nguyên các dòng đã có):

```yaml
  cv_gap_months: 3
  cv_include_val: true                     # val 2019-01 → 2021-09 là fold thứ 10 (FLOW 3.1)
  test_end: "2025-09-01"                   # chặn tập test: dữ liệu crawl thêm không lọt vào test
  random_state: 42
  model_version: model-v1                  # ghi vào forecast_*.csv; mô hình mới = model-v2, đóng băng riêng
```

**File mới `src/mekong/quality/snapshot.py`:**

```python
"""Chụp ảnh dataset + dữ liệu ngoài TRƯỚC khi crawl thêm, rồi kiểm "dữ liệu cũ không đổi" (G1–G3).

Chạy:  python -m mekong.quality.snapshot --save    [--tag 2025]   chép vào data/_snapshot_<tag>/
       python -m mekong.quality.snapshot --compare [--tag 2025]   so bản mới với snapshot
G1  ERA5 tháng (mọi tháng của snapshot): sai lệch tương đối < 1e-6, ngoài ngưỡng thì ghi log theo tháng
G2  dataset ML (≤ forecasting.test_end): trùng khớp; cột lệch do dữ liệu ngoài được G3 giải thích
G3  ONI / DMI / lưu lượng: chỉ GHI NHẬN số giá trị bị hiệu chỉnh hồi tố
Thoát 1 khi G2 có cột lệch không giải thích được -> dừng, tìm nguyên nhân trước khi làm tiếp.
"""
import argparse
import shutil
import sys

import numpy as np
import pandas as pd

from mekong.config import get_path, load_config, rpath, setup_logging
from mekong.features.external import load_dmi, load_discharge, load_oni
from mekong.quality.freeze import MANIFEST, file_sha256

ERA5_COLS = ["precip_sum", "rain_days", "dry_spell_max", "et0_sum", "tmax_mean", "tmax_max",
             "tmin_mean", "hot_days", "rh_mean", "wind_mean", "easterly_wind", "easterly_days",
             "sm_0_7", "sm_7_28", "sm_28_100"]
EXTERNAL_PREFIX = ("q_", "oni", "dmi")   # cột suy ra từ dữ liệu ngoài (G3)
EXT_FILES = ["oni.ascii.txt", "dmi.had.long.data", "discharge_daily.csv"]


def snapshot_dir(tag):
    return rpath(f"data/_snapshot_{tag}")


def save(cfg, tag):
    out = snapshot_dir(tag)
    if out.exists():
        sys.exit(f"{out} đã tồn tại: không ghi đè snapshot")
    out.mkdir(parents=True)
    proc, ext = get_path(cfg, "processed"), get_path(cfg, "external")
    files = [proc / "dataset_monthly_full.csv", proc / "dataset_monthly_ml.csv",
             *[ext / f for f in EXT_FILES], rpath(MANIFEST)]
    for f in files:
        shutil.copy2(f, out / f.name)
    (out / "SNAPSHOT.sha256").write_text("".join(f"{file_sha256(out / f.name)}  {f.name}\n" for f in files))
    print(f"đã chụp {len(files)} file vào {out}")


def _diff_frames(old, new, cols, rtol):
    """Số ô lệch theo cột giữa hai bảng đã căn theo (station, date)."""
    key = ["station", "date"]
    m = old[key + cols].merge(new[key + cols], on=key, how="left", suffixes=("_old", "_new"),
                              indicator=True).copy()
    missing = int((m["_merge"] == "left_only").sum())
    diffs = {}
    for c in cols:
        a, b = m[f"{c}_old"], m[f"{c}_new"]
        if a.dtype.kind in "fi" and b.dtype.kind in "fi":
            bad = ~np.isclose(a, b, rtol=rtol, atol=1e-9, equal_nan=True)
        else:
            bad = a.astype(str) != b.astype(str)
        if bad.any():
            diffs[c] = (int(bad.sum()), m.loc[bad, "date"].dt.strftime("%Y-%m").unique()[:6].tolist())
    return missing, diffs


def _series_changes(old, new, tol=1e-9):
    common = old.index.intersection(new.index)
    a, b = old.loc[common], new.loc[common]
    changed = ~np.isclose(a.to_numpy(dtype=float), b.to_numpy(dtype=float), atol=tol, equal_nan=True)
    return int(np.asarray(changed).sum()), len(common)


def compare(cfg, tag, log):
    snap, proc, ext = snapshot_dir(tag), get_path(cfg, "processed"), get_path(cfg, "external")
    old_full = pd.read_csv(snap / "dataset_monthly_full.csv", parse_dates=["date"])
    new_full = pd.read_csv(proc / "dataset_monthly_full.csv", parse_dates=["date"])
    old_ml = pd.read_csv(snap / "dataset_monthly_ml.csv", parse_dates=["date"])
    new_ml = pd.read_csv(proc / "dataset_monthly_ml.csv", parse_dates=["date"])
    rows = []

    # G1: ERA5 trên toàn bộ tháng của snapshot cũ
    miss, d1 = _diff_frames(old_full, new_full, ERA5_COLS, rtol=1e-6)
    for c, (n, months) in d1.items():
        log.warning("G1 %s: %d ô lệch > 1e-6, ví dụ tháng %s", c, n, months)
    rows.append({"check": "G1", "ok": not d1 and miss == 0,
                 "detail": f"{len(d1)} cột lệch, {miss} dòng cũ không còn"})

    # G3: dữ liệu ngoài (chỉ ghi nhận)
    calib = (cfg["period"]["calib_start"], cfg["period"]["calib_end"])
    pairs = {"oni": (load_oni(snap / EXT_FILES[0]), load_oni(ext / EXT_FILES[0])),
             "dmi": (load_dmi(snap / EXT_FILES[1]), load_dmi(ext / EXT_FILES[1]))}
    q_old, q_new = load_discharge(snap / EXT_FILES[2], calib), load_discharge(ext / EXT_FILES[2], calib)
    for c in q_old.columns:
        pairs[c] = (q_old[c].dropna(), q_new[c].dropna())
    g3 = {k: _series_changes(a, b) for k, (a, b) in pairs.items()}
    revised = {k: v for k, v in g3.items() if v[0]}
    for k, (n, tot) in revised.items():
        log.info("G3 %s: %d/%d giá trị cũ bị hiệu chỉnh hồi tố", k, n, tot)
    rows.append({"check": "G3", "ok": True, "detail": f"hiệu chỉnh hồi tố: {revised or 'không có'}"})

    # G2: dataset ML trong phạm vi đã khóa
    end = pd.Timestamp(cfg["forecasting"]["test_end"])
    old_ml, new_ml = old_ml[old_ml["date"] <= end], new_ml[new_ml["date"] <= end]
    cols = [c for c in old_ml.columns if c not in ("station", "date")]
    miss, d2 = _diff_frames(old_ml, new_ml, cols, rtol=0)
    explained = bool(revised) and {c for c in d2 if c.startswith(EXTERNAL_PREFIX)} == set(d2)
    for c, (n, months) in d2.items():
        log.warning("G2 %s: %d ô khác snapshot, ví dụ %s", c, n, months)
    ok2 = miss == 0 and len(new_ml) == len(old_ml) and (not d2 or explained)
    rows.append({"check": "G2", "ok": ok2,
                 "detail": f"{len(old_ml)} → {len(new_ml)} dòng; cột khác: {sorted(d2) or 0}"
                           + (" (do dữ liệu ngoài hiệu chỉnh, xem G3)" if d2 and explained else "")})

    last_full = new_full.groupby("station")["date"].max().min()
    rows.append({"check": "N2", "ok": True, "detail": f"tháng cuối hoàn chỉnh: {last_full:%Y-%m}"})
    return pd.DataFrame(rows)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--tag", default="2025")
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--save", action="store_true")
    g.add_argument("--compare", action="store_true")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    log = setup_logging("snapshot", cfg)
    if args.save:
        save(cfg, args.tag)
        return
    res = compare(cfg, args.tag, log)
    res.to_csv(get_path(cfg, "reports", mkdir=True) / "snapshot_compare.csv", index=False)
    for r in res.itertuples():
        print(f"{'OK  ' if r.ok else 'FAIL'} {r.check}: {r.detail}")
    sys.exit(0 if res.loc[res["check"] == "G2", "ok"].all() else 1)


if __name__ == "__main__":
    main()
```

**Lệnh:**

```bash
make check-raw && make snapshot
# sửa config.yaml: test_end, cv_include_val; period.end: auto
make fetch external validate build
make compare-snapshot          # thoát 1 nếu G2 lệch không giải thích được
make freeze-raw
```

**Kiểm tra / kết quả chạy thử** (trên bản sao, trước khi crawl, so dataset với chính nó; và một lần cố ý sửa 1 ô `precip_sum`):

```text
OK   G1: 0 cột lệch, 0 dòng cũ không còn
OK   G3: hiệu chỉnh hồi tố: không có
OK   G2: 4446 → 4446 dòng; cột khác: 0
OK   N2: tháng cuối hoàn chỉnh: 2025-12
--- sau khi sửa tay 1 ô precip_sum năm 1997-09:
FAIL G2: 4446 → 4446 dòng; cột khác: ['precip_sum']      (thoát mã 1)
```

Sau khi crawl thật, kỳ vọng: `N2` = 2026-09; G2 vẫn 4446 dòng trong phạm vi khóa.

## 1.3. Kiểm nghiệm dataset K1–K13 (Thứ Tư 28/10, ~1 giờ)

**Mục tiêu:** FLOW mục 2 yêu cầu chạy sau **mỗi** `make build`, "một dòng không đạt là dừng". Trước đây K3–K12 kiểm tay; nay có một lệnh.

| # | Cách kiểm trong code | Tiêu chí |
|---|---|---|
| K1 | `make check-raw` | 0 đổi, 0 mất |
| K2 | `make validate` | 0 ERROR |
| K3 | `len(full) == 13 × số tháng` | đúng |
| K4 | `duplicated(["station","date"])` trên full và ml | 0 |
| K5 | khoảng cách ngày giữa 2 tháng liền nhau, từng trạm | ∈ [28, 31] |
| K6 | `ml.isna().sum().sum()` | 0 |
| K7 | `reports/spei_sanity.csv` | mean ∈ ±0,05; std ∈ [0,9; 1,1]; tỉ lệ ≤ −1 ∈ [0,10; 0,25] |
| K8 | `target_spei3_h{h}` dịch lùi h tháng − `spei3` | sai lệch = 0 |
| K9 | `oni`, `dmi` không nằm trong đặc trưng; `max(train) + 3 tháng < min(val)`, tương tự val → test | đúng |
| K10 | crosstab split × lớp h1 trong phạm vi `test_end` | 579/2005/770; 93/308/28; 42/375/168 |
| K11 | SHA-256 hai dataset so với `reports/dataset_sha256.txt` | trùng |
| K12 | `et0_pm_vs_hg_corr` | > 0 ở mọi trạm |
| K13 | `make test` | pass toàn bộ |

**File mới `src/mekong/quality/dataset_checks.py`:**

```python
"""Kiểm nghiệm dataset tháng K3–K12 (FLOW mục 2). K1 = make check-raw, K2 = make validate, K13 = make test.

Chạy:  python -m mekong.quality.dataset_checks            kiểm, so SHA-256 với lần ghi trước (K11)
       python -m mekong.quality.dataset_checks --record   kiểm rồi ghi mốc SHA-256 mới
Đầu ra: reports/dataset_checks.csv, reports/dataset_sha256.txt; thoát 1 nếu có mục FAIL.
"""
import argparse
import sys

import pandas as pd

from mekong.config import get_path, load_config
from mekong.forecasting.preprocess import feature_columns, to_class
from mekong.quality.freeze import file_sha256

# Phân bố lớp h1 đã chốt (FLOW K10); đổi chỉ khi cố ý dựng lại dataset và ghi vào báo cáo
EXPECTED_H1 = {"train": [579, 2005, 770], "val": [93, 308, 28], "test": [42, 375, 168]}


def run_checks(cfg, record=False):
    proc, rep = get_path(cfg, "processed"), get_path(cfg, "reports", mkdir=True)
    full = pd.read_csv(proc / "dataset_monthly_full.csv", parse_dates=["date"])
    ml = pd.read_csv(proc / "dataset_monthly_ml.csv", parse_dates=["date"])
    fc, feat_cfg = cfg["forecasting"], cfg["features"]
    n_st = len(cfg["stations"])
    rows = []

    def add(code, name, ok, detail):
        rows.append({"check": code, "name": name, "ok": bool(ok), "detail": detail})

    n_months = full["date"].nunique()
    add("K3", "kích thước", len(full) == n_st * n_months, f"{len(full)} = {n_st} × {n_months}?")

    dup = int(full.duplicated(["station", "date"]).sum() + ml.duplicated(["station", "date"]).sum())
    add("K4", "khóa (station, date) duy nhất", dup == 0, f"{dup} dòng trùng")

    gaps = full.sort_values("date").groupby("station")["date"].diff().dt.days.dropna()
    add("K5", "chuỗi tháng liên tục", gaps.between(28, 31).all(),
        f"khoảng cách ngày ∈ [{gaps.min():.0f}, {gaps.max():.0f}]")

    n_nan = int(ml.isna().sum().sum())
    add("K6", "dataset ML không thiếu", n_nan == 0, f"{n_nan} ô NaN")

    san = pd.read_csv(rep / "spei_sanity.csv")
    ok7 = (san["mean"].abs().le(0.05) & san["std"].between(0.9, 1.1)
           & san["frac_dry"].between(0.10, 0.25)).all()
    add("K7", "SPEI chuẩn hóa", ok7, f"mean [{san['mean'].min()}, {san['mean'].max()}], "
        f"std [{san['std'].min()}, {san['std'].max()}], dry [{san['frac_dry'].min()}, {san['frac_dry'].max()}]")

    s = full.sort_values(["station", "date"])
    g = s.groupby("station")
    src = f"spei{feat_cfg['target_scale']}"
    err = max((g[f"target_{src}_h{h}"].shift(h) - s[src]).abs().max() for h in feat_cfg["horizons"])
    add("K8", "nhãn đúng vị trí", err == 0, f"sai lệch lớn nhất {err}")

    leak = sorted(set(fc["leak_cols"]) & set(feature_columns(ml, fc)))
    h_max = max(feat_cfg["horizons"])
    first = ml.groupby("split")["date"].min()
    last = ml.groupby("split")["date"].max()
    gap_ok = all(last[a] + pd.DateOffset(months=h_max) < first[b]
                 for a, b in (("train", "val"), ("val", "test")))
    add("K9", "không rò rỉ", not leak and gap_ok, f"cột rò rỉ {leak}; đệm ≥ {h_max} tháng: {gap_ok}")

    ml_locked = ml[ml["date"] <= pd.Timestamp(fc["test_end"])]
    cls = to_class(ml_locked["target_spei3_h1"], fc["class_thresholds"])
    tab = pd.crosstab(ml_locked["split"], cls).reindex(columns=[0, 1, 2], fill_value=0)
    got = {k: tab.loc[k].tolist() for k in EXPECTED_H1 if k in tab.index}
    add("K10", "phân bố lớp h1", got == EXPECTED_H1, str(got))

    sha = {name: file_sha256(proc / name) for name in ("dataset_monthly_full.csv", "dataset_monthly_ml.csv")}
    ref_path = rep / "dataset_sha256.txt"
    if ref_path.exists() and not record:
        old = dict(line.split()[::-1] for line in ref_path.read_text().splitlines() if line.strip())
        add("K11", "tái lập (SHA-256)", old == sha, "trùng" if old == sha else f"khác: {sorted(old)}")
    else:
        ref_path.write_text("".join(f"{d}  {n}\n" for n, d in sha.items()))
        add("K11", "tái lập (SHA-256)", True, f"đã ghi mốc mới {ref_path.name}")

    corr = san.drop_duplicates("station").set_index("station")["et0_pm_vs_hg_corr"]
    add("K12", "ET0 PM vs Hargreaves", (corr > 0).all(), f"min {corr.min()} ở {corr.idxmin()}")
    return pd.DataFrame(rows)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--record", action="store_true", help="ghi mốc SHA-256 mới cho K11")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    res = run_checks(cfg, args.record)
    res.to_csv(get_path(cfg, "reports") / "dataset_checks.csv", index=False)
    for r in res.itertuples():
        print(f"{'OK  ' if r.ok else 'FAIL'} {r.check:4s} {r.name}: {r.detail}")
    sys.exit(0 if res["ok"].all() else 1)


if __name__ == "__main__":
    main()
```

**Lệnh:** `make check-raw && make validate && make check-dataset && make test`

**Kết quả chạy thử (29/10, dataset hiện tại):**

```text
OK   K3   kích thước: 5460 = 13 × 420?
OK   K4   khóa (station, date) duy nhất: 0 dòng trùng
OK   K5   chuỗi tháng liên tục: khoảng cách ngày ∈ [28, 31]
OK   K6   dataset ML không thiếu: 0 ô NaN
OK   K7   SPEI chuẩn hóa: mean [-0.005, 0.009], std [0.975, 0.989], dry [0.156, 0.219]
OK   K8   nhãn đúng vị trí: sai lệch lớn nhất 0.0
OK   K9   không rò rỉ: cột rò rỉ []; đệm ≥ 3 tháng: True
OK   K10  phân bố lớp h1: {'train': [579, 2005, 770], 'val': [93, 308, 28], 'test': [42, 375, 168]}
OK   K11  tái lập (SHA-256): trùng
OK   K12  ET0 PM vs Hargreaves: min 0.333 ở BL
```

**Lưu ý K11 khi dữ liệu kéo dài:** dataset đổi là đúng kỳ vọng, nên sau bước 1.2 chạy `--record` để ghi mốc mới. K11 khi đó kiểm "build lại cho cùng kết quả", còn "dữ liệu cũ không đổi" do G2 đảm nhận.

## 1.4. Tiền xử lý: nhãn, 77 đặc trưng, pipeline, 10 fold (Thứ Năm 29/10)

**Mục tiêu:** tạo `model_input_h{1,2,3}.csv` và `feature_list_h{1,2,3}.json`, đầu vào **duy nhất** của khối 6–7.

**Đầu vào:** `dataset_monthly_ml.csv` (4446 × 94), `config.yaml` mục `forecasting`.

**Thuật toán (FLOW 3.1):**

1. **Chặn test:** `load_ml` giữ `date ≤ test_end` và log số dòng bị bỏ.
2. **Nhãn (A4):** `to_class`: SPEI ≤ −1 → 0 Hạn; −1 < SPEI < 1 → 1 Bình thường; ≥ 1 → 2 Ẩm. `y_reg` = SPEI-3(t+h).
3. **Chọn cột (A5):** bỏ `id_cols` (date, station, split), `drop_cols` (province, province_2025, lat, lon, month, et0_hg_sum), `leak_cols` (oni, dmi), mọi cột `target_*`. Còn **77 đặc trưng** (giữ `oni_lag2/3`, `dmi_lag1`).
4. **Biến đổi (A6, A7)**, đặt trong `Pipeline` nên được **fit lại ở từng fold**, chỉ nhìn dữ liệu train của fold:
   1. `HotDayFlag`: thêm `has_hot_day`.
   2. `LogFeatures`: `log1p` cho `hot_days`, `dry_spell_max`; `log` cho lưu lượng.
   3. Chỉ bộ linear: `DropColumns(linear_drop)` bỏ một vế của 9 cặp tương quan > 0,9 (kèm cột `_lag`).
   4. `StationMonthAnomaly`: (x − mean)/std theo (trạm, tháng) cho 3 tầng ẩm đất; cột `_lagk` tra theo tháng t−k.
   5. `ColumnTransformer`: one-hot trạm + passthrough (tree) hoặc `StandardScaler` (linear).
   6. Số cột: **tree 91** = 77 + 1 + 13; **linear 73** = 59 + 1 + 13.
5. **Fold (A9):** năm Y ∈ 2010–2018: học trên dòng `train` có `date < Y-01 − 3 tháng`, kiểm tra trên 12 tháng của Y. **Fold 10:** học trên toàn bộ `train` (đến 2018-09), kiểm tra trên `val`. Một tháng của 13 trạm luôn cùng một phía.
6. **Ghi (A10):** dữ liệu **chưa biến đổi** (vì biến đổi phải fit lại theo fold) + `feature_list_h*.json` có SHA-256 nguồn.

**File mới `src/mekong/forecasting/transformers.py`:**

```python
"""Bộ biến đổi đặc trưng theo chuẩn scikit-learn.

Mọi lớp nhận và trả về DataFrame; đặt trong Pipeline để fit lại ở từng fold (chống rò rỉ).
"""
import logging
import re

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin

log = logging.getLogger("forecasting.transformers")


def lag_of(col):
    """'sm_0_7_lag2' -> 2, 'sm_0_7' -> 0."""
    m = re.search(r"_lag(\d+)$", col)
    return int(m.group(1)) if m else 0


def expand_with_lags(cols, columns):
    """Danh sách cols + các cột <c>_lagk tương ứng có trong `columns` (giữ thứ tự, không trùng)."""
    out = []
    for c in cols:
        pat = re.compile(rf"{re.escape(c)}(_lag\d+)?")
        out += [x for x in columns if pat.fullmatch(x) and x not in out]
    return out


class HotDayFlag(BaseEstimator, TransformerMixin):
    """Thêm cờ has_hot_day: phần lớn số tháng có hot_days = 0."""

    def __init__(self, col="hot_days"):
        self.col = col

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        X = X.copy()
        X["has_hot_day"] = (X[self.col] > 0).astype(int)
        return X


class LogFeatures(BaseEstimator, TransformerMixin):
    """log1p cho cột đếm lệch phải, log cho lưu lượng (luôn > 0)."""

    def __init__(self, log1p_cols=(), log_cols=()):
        self.log1p_cols = log1p_cols
        self.log_cols = log_cols

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        X = X.copy()
        for c in self.log1p_cols:
            if c in X:
                X[c] = np.log1p(X[c].clip(lower=0))
        for c in self.log_cols:
            if c in X:
                X[c] = np.log(X[c].clip(lower=1e-6))
        return X


class DropColumns(BaseEstimator, TransformerMixin):
    """Bỏ các cột (kèm cột _lag của chúng); dùng cho bộ đặc trưng tuyến tính."""

    def __init__(self, cols=()):
        self.cols = cols

    def fit(self, X, y=None):
        self.columns_ = expand_with_lags(self.cols, X.columns)
        return self

    def transform(self, X):
        return X.drop(columns=[c for c in self.columns_ if c in X])


class StationMonthAnomaly(BaseEstimator, TransformerMixin):
    """(x - mean) / std theo (trạm, tháng trong năm), thống kê học trên dữ liệu fit.

    Cột <c>_lagk là giá trị của tháng t-k nên tra thống kê theo tháng t-k.
    """

    def __init__(self, cols=(), station_col="station", date_col="date"):
        self.cols = cols
        self.station_col = station_col
        self.date_col = date_col

    def _month_ref(self, X, col):
        month = pd.to_datetime(X[self.date_col]).dt.month
        return ((month - 1 - lag_of(col)) % 12 + 1).rename("month_ref")

    def fit(self, X, y=None):
        self.columns_ = expand_with_lags(self.cols, X.columns)
        self.stats_, self.global_ = {}, {}
        for c in self.columns_:
            g = X[c].groupby([X[self.station_col], self._month_ref(X, c)])
            self.stats_[c] = pd.DataFrame({"mean": g.mean(), "std": g.std()})
            self.global_[c] = (X[c].mean(), X[c].std())
        return self

    def transform(self, X):
        X = X.copy()
        for c in self.columns_:
            idx = pd.MultiIndex.from_arrays([X[self.station_col], self._month_ref(X, c)])
            st = self.stats_[c].reindex(idx)
            mean, std = st["mean"].to_numpy(), st["std"].to_numpy()
            g_mean, g_std = self.global_[c]
            miss = ~np.isfinite(mean)
            bad = ~np.isfinite(std) | (std == 0)
            if miss.any() or bad.any():
                log.warning("%s: %d dòng thiếu thống kê (trạm, tháng) -> dùng thống kê chung",
                            c, int((miss | bad).sum()))
            mean = np.where(miss, g_mean, mean)
            std = np.where(bad, g_std, std)
            X[c] = (X[c].to_numpy() - mean) / std
        return X
```

**File mới `src/mekong/forecasting/preprocess.py`:**

```python
"""Tầng model-ready: nhãn, chọn đặc trưng chống rò rỉ, pipeline tiền xử lý, fold thời gian.

Chạy:  python -m mekong.forecasting.preprocess [--horizons 1 2 3]
Đầu ra:
  data/processed/model_input_h{h}.csv   date, station, split, 77 đặc trưng thô, y_reg, y_cls, y_drought
  models/feature_list_h{h}.json         danh sách đặc trưng thô / sau biến đổi, cột bị loại, ngưỡng
"""
import argparse
import json
import logging
from datetime import datetime

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer, make_column_selector
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.transformers import (DropColumns, HotDayFlag, LogFeatures,
                                             StationMonthAnomaly)
from mekong.quality.freeze import file_sha256

log = logging.getLogger("forecasting.preprocess")


# ---------------------------------------------------------------- A4. nhãn
def to_class(spei, thresholds):
    """SPEI -> 0 Hạn (<= lo), 1 Bình thường, 2 Ẩm (>= hi)."""
    lo, hi = thresholds
    s = np.asarray(spei, dtype=float)
    return np.select([s <= lo, s >= hi], [0, 2], default=1)


def make_labels(df, h, thresholds, scale=3):
    y = df[f"target_spei{scale}_h{h}"]
    return pd.DataFrame({
        "y_reg": y,
        "y_cls": to_class(y, thresholds),
        "y_drought": df[f"target_drought_h{h}"].astype(int),
    }, index=df.index)


# ---------------------------------------------------------------- A5. chọn cột
def feature_columns(df, fc):
    """77 cột số được phép làm đặc trưng (đã loại định danh, metadata, rò rỉ, nhãn)."""
    banned = set(fc["id_cols"]) | set(fc["drop_cols"]) | set(fc["leak_cols"])
    return [c for c in df.columns if c not in banned and not c.startswith(("target_", "y_"))]


def select_features(df, fc):
    """Đầu vào của pipeline: date + station (dùng nội bộ) + 77 cột số."""
    return df[["date", "station", *feature_columns(df, fc)]]


# ---------------------------------------------------------------- A6, A7. pipeline
def build_preprocessor(kind, fc):
    """Pipeline tiền xử lý. kind = 'tree' (HGB, RF) hoặc 'linear' (Ridge, Logistic)."""
    if kind not in ("tree", "linear"):
        raise ValueError(f"kind phải là 'tree' hoặc 'linear', nhận {kind!r}")
    steps = [("hot", HotDayFlag()),
             ("log", LogFeatures(fc["log1p_cols"], fc["log_cols"]))]
    if kind == "linear":
        steps.append(("drop", DropColumns(fc["linear_drop"])))
    steps.append(("anom", StationMonthAnomaly(fc["anomaly_cols"])))
    ct = ColumnTransformer(
        [("station", OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["station"]),
         ("num", StandardScaler() if kind == "linear" else "passthrough",
          make_column_selector(dtype_include="number"))],
        remainder="drop", verbose_feature_names_out=False)
    ct.set_output(transform="pandas")
    steps.append(("ct", ct))
    return Pipeline(steps)


def get_feature_names(pre):
    """Tên cột sau biến đổi của một preprocessor đã fit (dùng cho SHAP, web)."""
    return list(pre.named_steps["ct"].get_feature_names_out())


# ---------------------------------------------------------------- A8, A9. chia tập
def split_frames(df):
    """{'train', 'val', 'test'} -> DataFrame; bỏ các dòng 'gap'."""
    return {name: df[df["split"] == name].reset_index(drop=True)
            for name in ("train", "val", "test")}


def time_series_folds(df, test_years, gap_months=3, include_val=False):
    """Fold mở rộng theo năm (FLOW 3.1 bước 4).

    Fold năm Y: học trên mọi dòng 'train' có date < Y-01 - gap_months, kiểm tra trên 12 tháng của Y.
    include_val=True: thêm fold thứ 10, học trên toàn bộ 'train', kiểm tra trên 'val'.
    Trả về list (train_idx, test_idx) là vị trí dòng của chính df (đưa thẳng vào cv=...).
    """
    df = df.reset_index(drop=True)
    dates = pd.to_datetime(df["date"])
    split = df["split"].to_numpy()
    is_train = split == "train"
    folds = []
    for year in test_years:
        train_end = pd.Timestamp(year, 1, 1) - pd.DateOffset(months=gap_months)
        tr = np.flatnonzero(is_train & (dates < train_end).to_numpy())
        te = np.flatnonzero(is_train & (dates.dt.year == year).to_numpy())
        if len(tr) and len(te):
            folds.append((tr, te))
    if include_val and (split == "val").any():
        folds.append((np.flatnonzero(is_train), np.flatnonzero(split == "val")))
    return folds


def train_val(df):
    """Các dòng train + val theo thứ tự thời gian, chỉ số liên tục (đầu vào cho CV 10 fold)."""
    return df[df["split"].isin(["train", "val"])].sort_values(["date", "station"]).reset_index(drop=True)


# ---------------------------------------------------------------- đọc / ghi
def load_ml(cfg):
    """dataset_monthly_ml.csv, CHẶN ở forecasting.test_end để dữ liệu crawl thêm không lọt vào test."""
    df = pd.read_csv(get_path(cfg, "processed") / "dataset_monthly_ml.csv", parse_dates=["date"])
    end = pd.Timestamp(cfg["forecasting"]["test_end"])
    n_cut = int((df["date"] > end).sum())
    if n_cut:
        log.info("bỏ %d dòng sau test_end=%s (dành cho nghiệm thu tiến, không vào test)",
                 n_cut, end.date())
    return df[df["date"] <= end].reset_index(drop=True)


def load_model_input(cfg, h):
    """Dùng ở giai đoạn mô hình: đọc model_input_h{h}.csv."""
    return pd.read_csv(get_path(cfg, "processed") / f"model_input_h{h}.csv", parse_dates=["date"])


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--horizons", nargs="*", type=int, help="mặc định: forecasting.horizons")
    args = ap.parse_args(argv)

    cfg = load_config(args.config)
    setup_logging("preprocess", cfg)
    fc = cfg["forecasting"]
    src = get_path(cfg, "processed") / "dataset_monthly_ml.csv"
    df = load_ml(cfg)
    feats = feature_columns(df, fc)
    log.info("%d đặc trưng thô; loại rò rỉ: %s", len(feats), fc["leak_cols"])
    models_dir = get_path(cfg, "models", mkdir=True)

    for h in args.horizons or fc["horizons"]:
        labels = make_labels(df, h, fc["class_thresholds"], cfg["features"]["target_scale"])
        out = pd.concat([df[fc["id_cols"]], df[feats], labels], axis=1)
        out.to_csv(get_path(cfg, "processed") / f"model_input_h{h}.csv", index=False)
        counts = pd.crosstab(out["split"], out["y_cls"]).loc[["train", "val", "test"]]
        log.info("h%d số mẫu theo lớp (0 Hạn, 1 BT, 2 Ẩm):\n%s", h, counts)

        train = split_frames(out)["train"]
        names = {k: get_feature_names(build_preprocessor(k, fc).fit(select_features(train, fc)))
                 for k in ("tree", "linear")}
        log.info("h%d: tree %d cột, linear %d cột sau biến đổi",
                 h, len(names["tree"]), len(names["linear"]))
        meta = {
            "horizon": h,
            "features_raw": feats,
            "features_tree": names["tree"],
            "features_linear": names["linear"],
            "leak_excluded": fc["leak_cols"],
            "class_thresholds": fc["class_thresholds"],
            "class_names": fc["class_names"],
            "test_end": fc["test_end"],
            "source": src.name,
            "source_sha256": file_sha256(src),
            "created": datetime.now().isoformat(timespec="seconds"),
        }
        path = models_dir / f"feature_list_h{h}.json"
        path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        log.info("đã ghi %s", path)


if __name__ == "__main__":
    main()
```

**File mới `tests/test_preprocess.py`** (9 test; tự bỏ qua nếu chưa có dataset):

```python
import numpy as np
import pandas as pd
import pytest

from mekong.config import get_path, load_config
from mekong.forecasting.preprocess import (build_preprocessor, feature_columns, load_ml, make_labels,
                                           select_features, split_frames, time_series_folds,
                                           to_class, train_val)

CFG = load_config()
FC = CFG.get("forecasting", {})
ML = get_path(CFG, "processed") / "dataset_monthly_ml.csv"
needs_data = pytest.mark.skipif(not ML.exists(), reason="chưa có dataset (make build)")


@pytest.fixture(scope="module")
def df():
    data = load_ml(CFG)
    return pd.concat([data, make_labels(data, 1, FC["class_thresholds"])], axis=1)


def test_to_class_boundaries():
    assert to_class([-1.0, -0.999, 0.999, 1.0], [-1.0, 1.0]).tolist() == [0, 1, 1, 2]


@needs_data
def test_feature_columns_no_leak(df):
    feats = feature_columns(df, FC)
    assert len(feats) == 77
    assert not {"oni", "dmi", "date", "split", "station", "lat", "lon", "month"} & set(feats)
    assert {"oni_lag2", "oni_lag3", "dmi_lag1"} <= set(feats)
    assert not [c for c in feats if c.startswith(("target_", "y_"))]


@needs_data
def test_label_counts_h1(df):
    counts = pd.crosstab(df["split"], df["y_cls"])
    assert counts.loc["train"].tolist() == [579, 2005, 770]
    assert counts.loc["val"].tolist() == [93, 308, 28]
    assert counts.loc["test"].tolist() == [42, 375, 168]


@needs_data
def test_test_set_locked(df):
    """Tập test giữ nguyên 585 dòng, kết thúc 2025-09 dù dữ liệu kéo dài thêm (FLOW 3.1 bước 1)."""
    test = df[df["split"] == "test"]
    assert len(test) == 585
    assert test["date"].max() == pd.Timestamp(FC["test_end"])


@needs_data
def test_anomaly_centered_on_train(df):
    train = split_frames(df)["train"]
    Xt = build_preprocessor("tree", FC).fit_transform(select_features(train, FC))
    assert np.allclose(Xt["sm_0_7"].groupby(train["station"]).mean(), 0, atol=1e-6)


@needs_data
@pytest.mark.parametrize("kind,n_cols", [("tree", 91), ("linear", 73)])
def test_transform_shape_finite(df, kind, n_cols):
    parts = split_frames(df)
    pre = build_preprocessor(kind, FC).fit(select_features(parts["train"], FC))
    for name in ("train", "val", "test"):
        Xt = pre.transform(select_features(parts[name], FC))
        assert Xt.shape[1] == n_cols
        assert np.isfinite(Xt.to_numpy()).all(), name


@needs_data
def test_lags_look_back_labels_look_forward(df):
    d = df.sort_values(["station", "date"])
    g = d.groupby("station")
    for col, expected in [("precip_sum_lag1", g["precip_sum"].shift(1)),
                          ("spei3_lag3", g["spei3"].shift(3)),
                          ("oni_lag2", g["oni"].shift(2)),
                          ("y_reg", g["spei3"].shift(-1))]:
        ok = expected.notna()
        assert np.allclose(d.loc[ok, col], expected[ok]), col


@needs_data
def test_cv_folds_10_with_gap(df):
    data = train_val(df)
    folds = time_series_folds(data, FC["cv_test_years"], FC["cv_gap_months"], include_val=True)
    assert len(folds) == 10
    assert (len(folds[0][0]), len(folds[0][1])) == (1950, 156)
    assert (data.iloc[folds[-1][1]]["split"] == "val").all()
    for tr, te in folds:
        assert data["date"].iloc[tr].max() < data["date"].iloc[te].min() - pd.DateOffset(months=3)
```

**Lệnh:**

```bash
make check-raw && make preprocess && make test
ls data/processed/model_input_h*.csv models/feature_list_h*.json
```

**Kết quả chạy thử:**

```text
77 đặc trưng thô; loại rò rỉ: ['oni', 'dmi']
h1 số mẫu theo lớp (0 Hạn, 1 BT, 2 Ẩm):      h2:                    h3:
split    0     1    2                        0    1    2             0    1    2
train  579  2005  770                       579 2005  770           567 2017  770
val     93   308   28                        93  296   40            93  284   52
test    42   375  168                        42  371  172            42  376  167
h1: tree 91 cột, linear 73 cột sau biến đổi
```

**Kiểm tra:** bảng h1 khớp K10; 91/73 cột; `make test` pass.

## 1.5. Baseline và module đánh giá (Thứ Sáu 30/10)

**Mục tiêu:** có thước đo **trước** khi làm mô hình (FLOW 3.2: "mô hình nào không vượt các baseline này thì không được dùng") và biết sớm h2 có triển vọng không.

**Sáu baseline:**

| # | Baseline | Thuật toán | Xác suất 3 lớp (cho RPSS) |
|---|----------|------------|---------------------------|
| 1 | Climatology (lớp) | lớp phổ biến nhất theo (trạm, tháng) trên train của fold | — |
| 2 | Climatology xác suất | tần suất 3 lớp theo (trạm, tháng), cộng 1 mỗi lớp | chính nó; **là mốc tham chiếu RPSS** |
| 3 | Persistence | ŷ = SPEI-3(t); lớp = ngưỡng ±1 | N(ŷ, σ_tháng), σ là độ lệch sai số trên train |
| 4 | Damped persistence | ρ_tháng = Σxy/Σx² trên train (x = SPEI-3(t), y = SPEI-3(t+h)); ŷ = ρ·x | N(ŷ, σ_tháng) |
| 5 | ARX | Ridge(α=1) trên `spei3, spei3_lag1, spei1, oni_lag2, month_sin, month_cos` | N(ŷ, σ_tháng) |
| 6 | Tuyến tính đầy đủ | Logistic C=0,01 balanced (lớp) + Ridge α=10 (SPEI), bộ linear 73 cột | từ Logistic |

**Đánh giá:** mọi baseline chạy trên **cùng 10 fold** của bước 1.4. Báo cáo: `cv_ba_mean` (trung bình BA 10 fold, tiêu chí chọn của FLOW 3.4), `val_ba` (fold 10), `train_minus_cv` (FLOW 5.2: cờ đỏ > 0,15), recall/precision Hạn, RPSS so với #2, skill RMSE so với #3.

**Module `evaluate.py`** (dùng chung đến Sprint 4):

1. `classification_metrics`: accuracy, BA, macro-F1, recall/precision Hạn, recall từng lớp, ma trận nhầm lẫn, **số lần báo Ẩm khi thực tế Hạn** (FLOW 5.2 bước 4).
2. `rps`: `Σ_{k=1..2}(F_k − O_k)²`, F/O là xác suất tích lũy dự báo/quan sát. `rpss = 1 − RPS_model/RPS_clim`.
3. `bootstrap_ci`: lấy mẫu có hoàn lại các **tháng**, giữ nguyên 13 trạm của tháng.
4. `paired_bootstrap`: hiệu số metric(a) − metric(b) trên **cùng** các tháng lấy mẫu; `significant` khi khoảng không chứa 0.
5. `by_group`: theo trạm, vùng (`coastal`), mùa (khô 12–5 / mưa 6–11).
6. `overfit_flag`: train − CV và CV − val, cờ đỏ > 0,15.

**File mới `src/mekong/forecasting/evaluate.py`:**

```python
"""Chỉ số đánh giá dùng chung cho mọi mô hình dự báo hạn (FLOW mục 4, 5).

Quy ước lớp: 0 Hạn, 1 Bình thường, 2 Ẩm (có thứ tự). Xác suất: mảng (n, 3) cùng thứ tự đó.
"""
import numpy as np
import pandas as pd
from sklearn.metrics import (accuracy_score, balanced_accuracy_score, confusion_matrix, f1_score,
                             mean_absolute_error, mean_squared_error, precision_score, r2_score,
                             recall_score)

DROUGHT = 0
LABELS = [0, 1, 2]
DRY_SEASON = [12, 1, 2, 3, 4, 5]


def drought_recall(y_true, y_pred):
    return recall_score(np.asarray(y_true) == DROUGHT, np.asarray(y_pred) == DROUGHT, zero_division=0)


def classification_metrics(y_true, y_pred):
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    d_true, d_pred = y_true == DROUGHT, y_pred == DROUGHT
    return {
        "accuracy": accuracy_score(y_true, y_pred),
        "balanced_accuracy": balanced_accuracy_score(y_true, y_pred),
        "macro_f1": f1_score(y_true, y_pred, average="macro", zero_division=0),
        "drought_recall": recall_score(d_true, d_pred, zero_division=0),
        "drought_precision": precision_score(d_true, d_pred, zero_division=0),
        "recall_per_class": recall_score(y_true, y_pred, labels=LABELS, average=None,
                                         zero_division=0).tolist(),
        "confusion": confusion_matrix(y_true, y_pred, labels=LABELS).tolist(),
        "wet_when_drought": int(((y_true == 0) & (y_pred == 2)).sum()),   # FLOW 5.2 bước 4
    }


def regression_metrics(y_true, y_pred, y_ref=None):
    """RMSE, MAE, R². y_ref: dự báo của baseline (persistence) -> skill = 1 − RMSE / RMSE_ref."""
    out = {
        "rmse": float(np.sqrt(mean_squared_error(y_true, y_pred))),
        "mae": float(mean_absolute_error(y_true, y_pred)),
        "r2": float(r2_score(y_true, y_pred)),
    }
    if y_ref is not None:
        out["skill_rmse"] = 1 - out["rmse"] / float(np.sqrt(mean_squared_error(y_true, y_ref)))
    return out


def rps(prob, y_true):
    """Ranked Probability Score trung bình cho 3 lớp có thứ tự (càng nhỏ càng tốt).

    RPS = Σ_{k=1..K-1} (F_k − O_k)², F là xác suất tích lũy dự báo, O là tích lũy one-hot."""
    prob = np.asarray(prob, dtype=float)
    obs = np.eye(3)[np.asarray(y_true, dtype=int)]
    cf, co = np.cumsum(prob, axis=1)[:, :-1], np.cumsum(obs, axis=1)[:, :-1]
    return float(np.mean(np.sum((cf - co) ** 2, axis=1)))


def rpss(prob_model, prob_ref, y_true):
    """1 − RPS_model / RPS_ref. > 0 nghĩa là xác suất tốt hơn climatology."""
    return 1 - rps(prob_model, y_true) / rps(prob_ref, y_true)


def interval_coverage(y, lo, hi):
    y = np.asarray(y)
    return float(np.mean((y >= np.asarray(lo)) & (y <= np.asarray(hi))))


def _month_groups(dates):
    months = pd.to_datetime(pd.Series(dates)).dt.to_period("M").to_numpy()
    return [np.flatnonzero(months == m) for m in np.unique(months)]


def bootstrap_ci(y_true, y_pred, dates, metric, n=1000, seed=42, alpha=0.05):
    """Khoảng tin cậy bằng block bootstrap theo THÁNG (giữ nguyên 13 trạm của mỗi tháng, FLOW 5.2).

    y_pred có thể là mảng 2 chiều (xác suất). Trả (giá trị toàn tập, cận dưới, cận trên)."""
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    groups = _month_groups(dates)
    rng = np.random.default_rng(seed)
    stats = []
    for _ in range(n):
        idx = np.concatenate([groups[i] for i in rng.integers(0, len(groups), len(groups))])
        stats.append(metric(y_true[idx], y_pred[idx]))
    lo, hi = np.nanpercentile(stats, [100 * alpha / 2, 100 * (1 - alpha / 2)])
    return float(metric(y_true, y_pred)), float(lo), float(hi)


def paired_bootstrap(y_true, pred_a, pred_b, dates, metric, n=1000, seed=42, alpha=0.05):
    """Hiệu số metric(a) − metric(b) trên CÙNG các tháng được lấy mẫu (so sánh theo cặp, FLOW 5.2).

    Kết luận "a tốt hơn b" chỉ khi cả khoảng nằm trên 0 (với metric càng lớn càng tốt)."""
    y_true, pred_a, pred_b = map(np.asarray, (y_true, pred_a, pred_b))
    groups = _month_groups(dates)
    rng = np.random.default_rng(seed)
    diffs = []
    for _ in range(n):
        idx = np.concatenate([groups[i] for i in rng.integers(0, len(groups), len(groups))])
        diffs.append(metric(y_true[idx], pred_a[idx]) - metric(y_true[idx], pred_b[idx]))
    lo, hi = np.nanpercentile(diffs, [100 * alpha / 2, 100 * (1 - alpha / 2)])
    point = metric(y_true, pred_a) - metric(y_true, pred_b)
    return {"diff": float(point), "lo": float(lo), "hi": float(hi), "significant": bool(lo > 0 or hi < 0)}


def by_group(df, y_true_col, y_pred_col, metric):
    """Chỉ số theo trạm, vùng (coastal) và mùa (khô 12–5 / mưa 6–11). df cần date, station, coastal."""
    d = df.assign(season=np.where(pd.to_datetime(df["date"]).dt.month.isin(DRY_SEASON), "khô", "mưa"))
    rows = []
    for g in ("station", "coastal", "season"):
        for key, part in d.groupby(g):
            rows.append({"group": g, "value": key, "n": len(part),
                         "score": float(metric(part[y_true_col], part[y_pred_col]))})
    return pd.DataFrame(rows)


def overfit_flag(train_score, cv_score, val_score=None, limit=0.15):
    """Cờ đỏ khi train − CV > limit hoặc CV − val > limit (FLOW 5.2 bước 5)."""
    gaps = {"train_minus_cv": train_score - cv_score}
    if val_score is not None:
        gaps["cv_minus_val"] = cv_score - val_score
    return {**gaps, "red_flag": any(v > limit for v in gaps.values())}
```

**File mới `src/mekong/forecasting/baseline.py`:**

```python
"""Sáu baseline (FLOW 3.2) chấm trên CV 10 fold (9 năm 2010–2018 + val), KHÔNG chạm test.

Chạy:  python -m mekong.forecasting.baseline   (sau mekong.forecasting.preprocess)
Đầu ra: reports/week3_baselines.csv  (3 horizon × 5 dòng; #1 và #2 chung dòng "climatology")
        data/processed/oof_baseline_h{h}.csv  (dự báo OOF của từng baseline, dùng lại ở Sprint 2)
"""
import argparse
import logging

import numpy as np
import pandas as pd
from scipy.stats import norm
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import balanced_accuracy_score
from sklearn.pipeline import Pipeline, make_pipeline
from sklearn.preprocessing import StandardScaler

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.evaluate import classification_metrics, regression_metrics, rpss
from mekong.forecasting.preprocess import (build_preprocessor, load_model_input, select_features,
                                           time_series_folds, to_class, train_val)

log = logging.getLogger("forecasting.baseline")

ARX_COLS = ["spei3", "spei3_lag1", "spei1", "oni_lag2", "month_sin", "month_cos"]


def gaussian_probs(mu, sd, thresholds):
    """P(Hạn), P(BT), P(Ẩm) khi SPEI ~ N(mu, sd)."""
    lo, hi = thresholds
    p0 = norm.cdf((lo - mu) / sd)
    p2 = 1 - norm.cdf((hi - mu) / sd)
    return np.column_stack([p0, 1 - p0 - p2, p2])


class _RegBaseline:
    """Baseline hồi quy SPEI: lớp = ngưỡng ±1 trên SPEI dự báo; xác suất = N(ŷ, σ_tháng) với σ học trên train."""

    def __init__(self, thresholds):
        self.thresholds = thresholds

    def _fit_sigma(self, train, pred):
        r = train["y_reg"].to_numpy() - pred
        self.sigma_ = pd.Series(r).groupby(train["date"].dt.month.to_numpy()).std()

    def predict(self, df):
        reg = self._reg(df)
        sd = self.sigma_.reindex(df["date"].dt.month).to_numpy()
        return reg, to_class(reg, self.thresholds), gaussian_probs(reg, sd, self.thresholds)


class Climatology:
    """#1 lớp phổ biến nhất và #2 tần suất lớp (cộng 1, tránh 0) theo (trạm, tháng)."""
    name = "climatology"

    def fit(self, train):
        keys = [train["station"], train["date"].dt.month.rename("m")]
        self.reg_ = train["y_reg"].groupby(keys).mean()
        counts = pd.crosstab(keys, train["y_cls"]).reindex(columns=[0, 1, 2], fill_value=0) + 1
        self.prob_ = counts.div(counts.sum(axis=1), axis=0)
        return self

    def predict(self, df):
        idx = pd.MultiIndex.from_arrays([df["station"], df["date"].dt.month])
        prob = self.prob_.reindex(idx).to_numpy()
        return self.reg_.reindex(idx).to_numpy(), prob.argmax(axis=1), prob


class Persistence(_RegBaseline):
    """#3 SPEI-3(t+h) = SPEI-3(t)."""
    name = "persistence"

    def _reg(self, df):
        return df["spei3"].to_numpy()

    def fit(self, train):
        self._fit_sigma(train, self._reg(train))
        return self


class DampedPersistence(_RegBaseline):
    """#4 ŷ = ρ_tháng × SPEI-3(t), ρ = Σxy / Σx² trên train theo tháng phát hành."""
    name = "damped_persistence"

    def fit(self, train):
        x, y, m = train["spei3"], train["y_reg"], train["date"].dt.month
        self.rho_ = (x * y).groupby(m).sum() / (x * x).groupby(m).sum()
        self._fit_sigma(train, self._reg(train))
        return self

    def _reg(self, df):
        return self.rho_.reindex(df["date"].dt.month).to_numpy() * df["spei3"].to_numpy()


class ARX(_RegBaseline):
    """#5 Ridge trên 6 biến (quán tính + ENSO + mùa)."""
    name = "arx"

    def fit(self, train):
        self.model_ = make_pipeline(StandardScaler(), Ridge(alpha=1.0)).fit(train[ARX_COLS], train["y_reg"])
        self._fit_sigma(train, self._reg(train))
        return self

    def _reg(self, df):
        return self.model_.predict(df[ARX_COLS])


class LinearFull:
    """#6 Logistic (C=0.01, balanced) cho lớp/xác suất + Ridge cho SPEI, bộ 'linear' 73 cột."""
    name = "linear_full"

    def __init__(self, fc):
        self.fc = fc

    def fit(self, train):
        X = select_features(train, self.fc)
        self.clf_ = Pipeline([("prep", build_preprocessor("linear", self.fc)),
                              ("model", LogisticRegression(C=0.01, class_weight="balanced", max_iter=3000))])
        self.reg_ = Pipeline([("prep", build_preprocessor("linear", self.fc)), ("model", Ridge(alpha=10.0))])
        self.clf_.fit(X, train["y_cls"])
        self.reg_.fit(X, train["y_reg"])
        return self

    def predict(self, df):
        X = select_features(df, self.fc)
        prob = self.clf_.predict_proba(X)
        return self.reg_.predict(X), prob.argmax(axis=1), prob


def make_baselines(fc):
    th = fc["class_thresholds"]
    return [Climatology(), Persistence(th), DampedPersistence(th), ARX(th), LinearFull(fc)]


def cross_validate(data, fc):
    """Chạy mọi baseline trên 10 fold; trả DataFrame OOF (một dòng mỗi mẫu × baseline × phần)."""
    folds = time_series_folds(data, fc["cv_test_years"], fc["cv_gap_months"], fc.get("cv_include_val", True))
    rows = []
    for tr, te in folds:
        train, test = data.iloc[tr], data.iloc[te]
        fold = "val" if (test["split"] == "val").all() else str(test["date"].dt.year.iloc[0])
        for b in make_baselines(fc):
            b.fit(train)
            for part, frame in (("test", test), ("train", train)):
                reg, cls, prob = b.predict(frame)
                rows.append(pd.DataFrame({
                    "model": b.name, "fold": fold, "part": part, "date": frame["date"].to_numpy(),
                    "station": frame["station"].to_numpy(), "y_reg": frame["y_reg"].to_numpy(),
                    "y_cls": frame["y_cls"].to_numpy(), "reg": reg, "cls": cls,
                    "p0": prob[:, 0], "p1": prob[:, 1], "p2": prob[:, 2]}))
    return pd.concat(rows, ignore_index=True)


def summarize(oof):
    """Bảng chỉ số: BA trung bình 10 fold (tiêu chí chọn), BA val, chênh train − CV, RPSS, skill RMSE."""
    test = oof[oof["part"] == "test"]
    key = ["fold", "date", "station"]
    clim = test[test["model"] == "climatology"].set_index(key)
    pers = test[test["model"] == "persistence"].set_index(key)
    rows = []
    for name, g in test.groupby("model", sort=False):
        g = g.set_index(key)
        per_fold = g.groupby("fold").apply(lambda d: balanced_accuracy_score(d["y_cls"], d["cls"]))
        tr = oof[(oof["part"] == "train") & (oof["model"] == name)]
        train_ba = tr.groupby("fold").apply(lambda d: balanced_accuracy_score(d["y_cls"], d["cls"])).mean()
        m = classification_metrics(g["y_cls"], g["cls"])
        prob = g[["p0", "p1", "p2"]].to_numpy()
        ref = clim.loc[g.index, ["p0", "p1", "p2"]].to_numpy()
        reg = regression_metrics(g["y_reg"], g["reg"], y_ref=pers.loc[g.index, "reg"])
        rows.append({"model": name, "cv_ba_mean": per_fold.mean(), "cv_ba_std": per_fold.std(),
                     "val_ba": per_fold.get("val", np.nan), "train_ba": train_ba,
                     "train_minus_cv": train_ba - per_fold.mean(),
                     "oof_ba": m["balanced_accuracy"], "drought_recall": m["drought_recall"],
                     "drought_precision": m["drought_precision"], "rpss": rpss(prob, ref, g["y_cls"]),
                     "rmse": reg["rmse"], "skill_rmse_vs_persistence": reg["skill_rmse"]})
    return pd.DataFrame(rows)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)

    cfg = load_config(args.config)
    setup_logging("baseline", cfg)
    fc = cfg["forecasting"]
    tables = []
    for h in fc["horizons"]:
        data = train_val(load_model_input(cfg, h))
        oof = cross_validate(data, fc)
        oof[oof["part"] == "test"].drop(columns="part").to_csv(
            get_path(cfg, "processed") / f"oof_baseline_h{h}.csv", index=False)
        tables.append(summarize(oof).assign(horizon=h))
    res = pd.concat(tables, ignore_index=True)
    res = res[["horizon", *[c for c in res.columns if c != "horizon"]]].round(3)
    out = get_path(cfg, "reports", mkdir=True) / "week3_baselines.csv"
    res.to_csv(out, index=False)
    print(res[["horizon", "model", "cv_ba_mean", "val_ba", "drought_recall", "rpss",
               "skill_rmse_vs_persistence", "train_minus_cv"]].to_string(index=False))
    log.info("đã ghi %s", out)


if __name__ == "__main__":
    main()
```

**File mới `tests/test_evaluate.py`** (6 test):

```python
import numpy as np
import pandas as pd

from mekong.forecasting.evaluate import (bootstrap_ci, classification_metrics, paired_bootstrap,
                                         regression_metrics, rps, rpss)


def test_perfect_prediction():
    y = np.array([0, 1, 2, 1, 0])
    m = classification_metrics(y, y)
    assert m["balanced_accuracy"] == 1 and m["drought_recall"] == 1


def test_constant_normal_has_ba_one_third():
    """Đoán luôn 'Bình thường' có accuracy cao nhưng BA = 1/3 (FLOW 4.1)."""
    y = np.array([0] * 10 + [1] * 60 + [2] * 30)
    m = classification_metrics(y, np.ones_like(y))
    assert m["accuracy"] == 0.6 and abs(m["balanced_accuracy"] - 1 / 3) < 1e-12


def test_skill_zero_when_equal_reference():
    y, p = np.array([0.1, -1.2, 0.5]), np.array([0.0, -1.0, 0.3])
    assert abs(regression_metrics(y, p, y_ref=p)["skill_rmse"]) < 1e-12


def test_rps_and_rpss():
    y = np.array([0, 1, 2])
    assert rps(np.eye(3)[y], y) == 0
    clim = np.full((3, 3), 1 / 3)
    assert rpss(np.eye(3)[y], clim, y) == 1
    assert abs(rpss(clim, clim, y)) < 1e-12


def _fake(seed=0):
    rng = np.random.default_rng(seed)
    dates = np.repeat(pd.date_range("2022-01-01", periods=40, freq="MS"), 13)
    y = rng.integers(0, 3, len(dates))
    good = np.where(rng.random(len(dates)) < 0.8, y, rng.integers(0, 3, len(dates)))
    bad = rng.integers(0, 3, len(dates))
    return dates, y, good, bad


def test_bootstrap_ci_contains_point():
    dates, y, good, _ = _fake()
    point, lo, hi = bootstrap_ci(y, good, dates, lambda a, b: (a == b).mean(), n=300)
    assert lo <= point <= hi


def test_paired_bootstrap_detects_better_model():
    dates, y, good, bad = _fake()
    res = paired_bootstrap(y, good, bad, dates, lambda a, b: (a == b).mean(), n=300)
    assert res["significant"] and res["lo"] > 0
```

**Lệnh:** `make baseline && column -s, -t < reports/week3_baselines.csv`

**Kết quả chạy thử (CV 10 fold; val = fold 10):**

| h | Baseline | BA CV (TB 10 fold) | BA val | Recall Hạn (OOF) | RPSS | Skill RMSE vs Persistence | Train − CV |
|---|---|---|---|---|---|---|---|
| 1 | Climatology | 0,378 | 0,333 | 0,000 | 0,000 | −0,467 | −0,040 |
| 1 | Persistence | 0,612 | **0,569** | 0,574 | 0,408 | 0 | 0,055 |
| 1 | Damped persistence | 0,565 | 0,493 | 0,421 | 0,433 | 0,078 | 0,041 |
| 1 | ARX | 0,589 | **0,477** | 0,508 | 0,469 | 0,119 | 0,039 |
| 1 | Tuyến tính đầy đủ | **0,742** | 0,660 | 0,777 | 0,308 | 0,213 | 0,081 |
| 2 | Climatology | 0,378 | 0,333 | 0,000 | 0,000 | −0,087 | −0,039 |
| 2 | Persistence | 0,473 | **0,509** | 0,390 | 0,146 | 0 | 0,076 |
| 2 | Damped persistence | 0,457 | 0,428 | 0,149 | 0,232 | 0,120 | 0,010 |
| 2 | ARX | 0,527 | **0,402** | 0,340 | 0,308 | 0,248 | 0,012 |
| 2 | Tuyến tính đầy đủ | **0,607** | 0,486 | 0,618 | 0,088 | 0,242 | **0,153** |
| 3 | Climatology | 0,379 | 0,333 | 0,000 | 0,000 | 0,122 | −0,040 |
| 3 | Persistence | 0,357 | **0,431** | 0,257 | −0,059 | 0 | 0,086 |
| 3 | Damped persistence | 0,406 | 0,380 | 0,062 | 0,123 | 0,205 | −0,017 |
| 3 | ARX | 0,379 | 0,333 | 0,129 | 0,126 | 0,233 | 0,012 |
| 3 | Tuyến tính đầy đủ | **0,433** | 0,412 | 0,402 | −0,035 | 0,247 | **0,240** |

**Kiểm chéo:** BA val của Persistence (0,569 / 0,509 / 0,431) và ARX (0,477 / 0,402 / 0,333) **trùng khớp** số trong `report_29.md` mục 4.2 (tính bằng script khác). Đây là bằng chứng pipeline mới tái lập đúng kết quả cũ.

**Đọc kết quả bằng quy tắc ghi sẵn:**

| Quan sát | Kết luận | Kết quả 29/10 |
|----------|----------|---------------|
| Climatology BA ≈ 0,33–0,40 | Đúng kỳ vọng | 0,378 ✓ |
| Tuyến tính h1 BA ≥ Persistence h1 | Pipeline đúng, qua cổng | 0,742 ≥ 0,612 ✓ |
| Tuyến tính h2 BA CV ≥ 0,55 | h2 có triển vọng; Sprint 2 làm bình thường | 0,607 ✓ (nhưng val 0,486 và train − CV = 0,153 → cờ đỏ overfit, Sprint 2 phải siết) |
| Tuyến tính h2 BA < 0,50 | Kích hoạt phương án R1 | Không |
| h3: mọi baseline ≤ 0,43 | h3 khó; giữ tiêu chí "vượt baseline" (FLOW 4.3) | Đúng như FLOW dự báo |

**Ghi kết quả:** bảng trên vào `docs/sprint1_report.md`, kèm nhận xét cờ đỏ h2/h3 của tuyến tính đầy đủ.

## 1.6. Đăng ký trước cách đánh giá (Thứ Bảy 31/10, ~2 giờ)

**Mục tiêu:** khóa luật chơi trước khi thấy test (FLOW 3.4 bước 2). `select.py` ở Sprint 2 **từ chối chạy** nếu file này chưa tồn tại.

**File mới `docs/PREREGISTRATION.md`** (toàn văn, điền ngày rồi commit):

```markdown
# Đăng ký trước: đánh giá mô hình dự báo hạn (model-v1)

Ngày đăng ký: 31/10/2026 · Commit: <điền mã commit> · Tag: prereg-v1

## 1. Dữ liệu
- Nhãn: SPEI-3 của tháng t+h (h = 1, 2, 3), giai đoạn chuẩn 1991–2020 cố định.
  Lớp: Hạn ≤ −1 < Bình thường < 1 ≤ Ẩm.
- Train 1997-04 → 2018-09; val 2019-01 → 2021-09; test 2022-01 → 2025-09 (585 dòng, khóa bằng test_end).
- Vùng đệm 3 tháng cuối train và cuối val.

## 2. Chọn mô hình (chỉ dùng train + val)
- Ứng viên cố định theo FLOW 3.3: logit, logit_hgb, ridge_hgb; lưới tham số trong models.py.
- Giới hạn: max_depth ≤ 6, min_samples_leaf ≥ 30, C ≤ 0.1; loại cấu hình có BA train − BA CV > 0,15.
- Bias lớp chọn trên OOF (lưới [−2; 2] bước 0,1): BA lớn nhất trong các bias có recall Hạn OOF ≥ 0,60.
- Xác suất báo cáo và dùng cho RPSS: hiệu chỉnh Platt đa lớp fit trên OOF, chỉ giữ khi RPSS OOF
  (hiệu chỉnh bỏ fold) tăng; LỚP vẫn quyết bằng xác suất gốc + bias.
- Chọn theo TRUNG BÌNH BA 10 fold (9 năm 2010–2018 + val). Chênh < 0,01 thì chọn ứng viên đơn giản hơn.
- Val KHÔNG dùng để chọn lại.

## 3. Test
- Fit lại cấu hình đã chọn trên train + val, chạy test MỘT lần (reports/TEST_RUN.lock).
- Khoảng tin cậy 95%: bootstrap 1000 lần theo THÁNG. So sánh theo cặp với từng baseline.

## 4. Tiêu chí thành công (FLOW 4.2)
| Mã | Tiêu chí |
|---|---|
| E1a | BA h1 ≥ 0,60 |
| E1b | Recall Hạn h1 ≥ 0,60 |
| E1c | BA h2 ≥ 0,60 |
| E1d | BA h3 > Persistence và > Climatology (cận dưới CI hiệu số theo cặp > 0) |
| E1e | RPSS > 0 ở cả 3 horizon (tham chiếu: Climatology xác suất) |
| E1f | Skill RMSE so với Persistence > 0 ở cả 3 horizon |
| E1g | Độ phủ q10–q90 trong 70–90% |
Báo cáo thêm, không đặt ngưỡng: precision Hạn, ma trận nhầm lẫn, chỉ số theo mùa/vùng/trạm.
Không cam kết BA h3 ≥ 0,60 (FLOW 4.3).

## 5. Quy tắc khi trượt
- Không chạy lại test để "cho đẹp". Báo cáo trung thực từng tiêu chí ✓/✗ kèm CI.
- Nếu bắt buộc chạy lại (lỗi code, không phải vì kết quả xấu): --force-test, ghi lý do và CẢ HAI kết quả.
- Mọi thay đổi sau khi đóng băng là model-v2, đóng băng và đánh giá riêng.
```

**Lệnh:**

```bash
git add docs/PREREGISTRATION.md && git commit -m "Đăng ký trước chỉ số đánh giá"
git tag -a prereg-v1 -m "Đăng ký chỉ số trước khi chạy test"
```

## 1.7. Bắt đầu thu thập dữ liệu thủ công (mỗi ngày 1 giờ, xuyên suốt)

**Mục tiêu theo FLOW 7.3 và 6:** kho ≥ **60 tài liệu**, phủ 13 tỉnh và 6 nhóm cây/con; nhãn mặn càng sớm càng tốt (≥ 150 mới đủ cho ROC-AUC). Đây là việc tốn thời gian thật nhất.

| Loại | Cuối Sprint 1 | Cuối Sprint 2 | Cuối Sprint 3 (nghiệm thu) | Mức tối thiểu để vẫn deploy |
|------|---------------|---------------|-----------------------------|------------------------------|
| Tài liệu (`data/knowledge/raw/`) | ≥ 15 | ≥ 35 | **≥ 60** (FLOW) | 30, ghi rõ phạm vi thu hẹp |
| Nhãn mặn có giá trị ‰ | ≥ 25 | ≥ 60 | ≥ 100 | 60 (chỉ bảng chéo + kappa) |

**Sửa file `data/knowledge/manifest.csv`:** thêm 2 cột cuối `effective_date,status` (Sprint 3 dùng để bỏ tài liệu hết hiệu lực):

```text
doc_id,title,issuer,year,doc_type,provinces,topics,language,file,url,effective_date,status
KC_DBSCL_2024_01,Khuyến cáo ứng phó hạn mặn mùa khô 2023–2024,Bộ NN&PTNT,2023,khuyen_cao,DBSCL,rice|durian|coconut|domestic,vi,kc_dbscl_2024_01.pdf,https://...,2023-11-15,active
```

Quy ước: `provinces` là mã trạm (BT, TV, ...) hoặc `DBSCL` cho tài liệu cấp vùng, phân tách `|`; `topics` dùng đúng 6 mã cây/con của `agri_profile.yaml` + `domestic`, `drought`, `salinity`.

**Thứ tự ưu tiên tài liệu:** (1) cấp vùng ĐBSCL; (2) theo cây: sầu riêng, lúa, dừa, tôm; (3) cấp tỉnh. **Ưu tiên nhãn:** tháng 2–4 năm 2016, 2020, 2024 tại BT, TV, ST, BL, CM. Đơn vị ‰ (g/l); số liệu mg/l clorua để trống `salinity_max_ppt` và ghi chú trong `source`; mỗi dòng có `url`. Một bản tin nhiều trạm: nhập tối đa 3 trạm đại diện.

**File mới `src/mekong/rag/corpus_status.py`** (đếm tiến độ, chạy cuối mỗi ngày):

```python
"""Tiến độ thu thập thủ công: kho tài liệu RAG và nhãn mặn (FLOW 6, 7.3).

Chạy:  python -m mekong.rag.corpus_status
Kiểm: số tài liệu (mục tiêu ≥ 60), độ phủ 13 tỉnh và 6 nhóm cây/con, file có thật trên đĩa,
      số nhãn mặn có giá trị ‰ (≥ 150 mới đủ cho đánh giá ROC-AUC).
"""
import argparse

import pandas as pd
import yaml

from mekong.config import get_path, load_config

MANIFEST_COLS = ["doc_id", "title", "issuer", "year", "doc_type", "provinces", "topics", "language",
                 "file", "url", "effective_date", "status"]
CROP_GROUPS = ["rice", "durian", "fruit_general", "vegetables", "coconut", "shrimp"]


def split_list(s):
    """'BT|TV;DBSCL' -> ['BT', 'TV', 'DBSCL']."""
    return [x.strip() for x in str(s).replace(";", "|").split("|") if x.strip() and x != "nan"]


def corpus_report(cfg):
    kdir, ext = get_path(cfg, "knowledge"), get_path(cfg, "external")
    man = pd.read_csv(kdir / "manifest.csv", dtype=str)
    stations = [s["id"] for s in cfg["stations"]]
    prov = {p for v in man["provinces"] for p in split_list(v)}
    topics = {t for v in man["topics"] for t in split_list(v)}
    agri = yaml.safe_load(open(ext / "agri_profile.yaml", encoding="utf-8"))
    labels = pd.read_csv(ext / "salinity_observations_template.csv")
    return {
        "documents": len(man),
        "manifest_missing_cols": [c for c in MANIFEST_COLS if c not in man.columns],
        "provinces_covered": f"{len(prov & set(stations))}/13" + (" + cấp vùng DBSCL" if "DBSCL" in prov else ""),
        "crop_groups_covered": f"{len(topics & set(CROP_GROUPS))}/6 {sorted(topics & set(CROP_GROUPS))}",
        "crop_groups_in_profile": sorted({c for v in agri["provinces"].values() for c in v}),
        "files_missing_on_disk": [f for f in man["file"].dropna() if not (kdir / "raw" / f).exists()],
        "salinity_labels_total": len(labels),
        "salinity_labels_with_ppt": int(labels["salinity_max_ppt"].notna().sum()),
        "salinity_label_years": sorted(pd.to_datetime(labels["date"]).dt.year.unique().tolist()),
    }


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)
    for k, v in corpus_report(load_config(args.config)).items():
        print(f"{k:26s} {v}")


if __name__ == "__main__":
    main()
```

**Kết quả chạy thử (29/10):** `documents 0`, `manifest_missing_cols ['effective_date', 'status']`, `salinity_labels_with_ppt 0`. Đúng với hiện trạng FLOW: "kho tài liệu 0 file".

## 1.8. Hợp đồng dữ liệu cho API (Chủ Nhật 01/11, ~2 giờ)

**Mục tiêu:** chốt **hình dạng JSON** để Sprint 3 (API) và Sprint 4 (UI) làm song song, và để thay `mock.js` mà **không sửa component** (FLOW 8.3 bước 1).

**Cách làm:** đọc `website_ui/src/api/mock.js`; mỗi hàm trả dữ liệu thành một mô hình pydantic **giữ nguyên tên trường của mock** (ví dụ `q50`, `probs.drought`, `parts.flow`, `cropName`). Thêm `ForecastRow` là một dòng của `forecast_<tháng>.csv` mà Sprint 2 sẽ ghi, và `forecast_rows_to_response` để ghép 3 dòng CSV thành đúng dạng `getForecast` của mock.

**Cài thêm:** `pip install "pydantic>=2"` (FastAPI ở Sprint 3 kéo theo).

**File mới `src/mekong/api/schemas.py`:**

```python
"""Hợp đồng dữ liệu giữa backend và website_ui (khớp hình dạng trả về của website_ui/src/api/mock.js).

Giữ nguyên tên trường của mock để thay mock bằng API thật mà không phải sửa component (FLOW 8.3 bước 1).
"""
from typing import Literal, Optional

from pydantic import BaseModel, Field

Level = Literal["low", "medium", "high"]

# Cột của data/processed/forecast_<YYYY-MM>.csv (do forecasting.predict ghi, Sprint 2)
FORECAST_COLUMNS = ["run_month", "station", "horizon", "target_month", "spei_pred", "q10", "q90",
                    "p_drought", "p_normal", "p_wet", "cls", "model_version"]
# Cột của data/processed/salinity_risk.csv (do salinity.sri ghi, Sprint 2)
SALINITY_COLUMNS = ["run_month", "station", "horizon", "target_month", "sri", "flow", "drought",
                    "wind", "tide", "factor", "dry", "level"]


class ForecastRow(BaseModel):
    """Một dòng của forecast_<tháng>.csv."""
    run_month: str
    station: str
    horizon: int = Field(ge=1, le=3)
    target_month: str
    spei_pred: float
    q10: float
    q90: float
    p_drought: float = Field(ge=0, le=1)
    p_normal: float = Field(ge=0, le=1)
    p_wet: float = Field(ge=0, le=1)
    cls: int = Field(ge=0, le=2)
    model_version: str


class Station(BaseModel):
    id: str
    name: str
    province2025: str
    lat: float
    lon: float
    coastal: int
    crops: list[str] = []


class Probs(BaseModel):
    drought: float
    normal: float
    wet: float


class HorizonForecast(BaseModel):
    h: int
    target: str
    q50: float            # = spei_pred
    q10: float
    q90: float
    probs: Probs
    cls: int
    observed: Optional[float] = None


class ForecastResponse(BaseModel):
    station: str
    issued: str
    horizons: list[HorizonForecast]
    model_version: str = ""


class SriParts(BaseModel):
    flow: float
    drought: float
    wind: float
    tide: float


class SalinityHorizon(BaseModel):
    h: int
    target: str
    sri: float
    parts: SriParts
    factor: float
    dry: bool
    level: Level


class SalinityItem(BaseModel):
    station: str
    horizons: list[SalinityHorizon]


class SalinityResponse(BaseModel):
    month: str
    thresholds: dict[str, float]          # {"p60": ..., "p85": ...}
    labels: dict[str, str]
    items: list[SalinityItem]


class ExplainValue(BaseModel):
    feature: str
    label: str
    raw: Optional[float] = None
    shap: float


class ExplainResponse(BaseModel):
    station: str
    h: int
    month: str
    base: float
    prediction: float
    values: list[ExplainValue]


class MetricsHorizon(BaseModel):
    h: int
    confusion: list[list[int]]
    recall: list[float]
    balanced_accuracy: float
    ci95: Optional[dict[str, list[float]]] = None     # {"balanced_accuracy": [lo, hi], ...}


class Criterion(BaseModel):
    id: str              # E1a ... E1g
    text: str
    passed: bool


class MetricsResponse(BaseModel):
    split: str
    classes: list[str]
    target: float
    horizons: list[MetricsHorizon]
    baselines: list[dict]                    # [{"model": "persistence", "ba": [h1, h2, h3]}]
    criteria: list[Criterion] = []


class Source(BaseModel):
    title: str
    source: str
    note: str = ""
    page: Optional[int] = None
    cited_text: Optional[str] = None


class Action(BaseModel):
    id: int
    priority: int = Field(ge=1, le=3)       # 1 khẩn, 2 nên làm, 3 theo dõi
    crop: Optional[str] = None
    cropName: Optional[str] = None
    title: str
    why: str
    sources: list[Source] = []
    explanation: Optional[str] = None
    stations: list[str] = []                 # trạm kích hoạt (khi gộp tỉnh/thành 2025)


class RecommendationsResponse(BaseModel):
    station: str
    month: str
    crops: list[str]
    actions: list[Action]


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=300)
    station: str
    month: Optional[str] = None


class ChatAnswer(BaseModel):
    answer: str
    sources: list[Source] = []
    used_llm: bool = False


class Health(BaseModel):
    status: Literal["ok", "degraded"]
    latest_month: Optional[str]
    months: list[str]
    model_version: str
    frozen_ok: bool


def forecast_rows_to_response(rows: list[ForecastRow], observed: dict[str, float] | None = None):
    """Ghép 3 dòng CSV (h1–h3) của một trạm thành ForecastResponse; observed: {target_month: spei3}."""
    rows = sorted(rows, key=lambda r: r.horizon)
    observed = observed or {}
    return ForecastResponse(
        station=rows[0].station, issued=rows[0].run_month, model_version=rows[0].model_version,
        horizons=[HorizonForecast(h=r.horizon, target=r.target_month, q50=r.spei_pred, q10=r.q10,
                                  q90=r.q90, cls=r.cls, observed=observed.get(r.target_month),
                                  probs=Probs(drought=r.p_drought, normal=r.p_normal, wet=r.p_wet))
                  for r in rows])
```

**File mới `tests/test_schemas.py`:**

```python
import pytest

schemas = pytest.importorskip("mekong.api.schemas")   # cần pydantic (pip install "pydantic>=2")


def test_forecast_columns_match_row_model():
    assert schemas.FORECAST_COLUMNS == list(schemas.ForecastRow.model_fields)


def test_rows_to_response_has_mock_shape():
    rows = [schemas.ForecastRow(run_month="2025-09", station="BT", horizon=h,
                                target_month=f"2025-{9 + h:02d}", spei_pred=-0.5, q10=-1.4, q90=0.4,
                                p_drought=0.3, p_normal=0.6, p_wet=0.1, cls=1, model_version="model-v1")
            for h in (3, 1, 2)]
    out = schemas.forecast_rows_to_response(rows, {"2025-10": -0.2}).model_dump()
    assert [x["h"] for x in out["horizons"]] == [1, 2, 3]
    assert set(out["horizons"][0]) == {"h", "target", "q50", "q10", "q90", "probs", "cls", "observed"}
    assert out["horizons"][0]["observed"] == -0.2 and out["horizons"][1]["observed"] is None


def test_chat_request_length_limit():
    with pytest.raises(Exception):
        schemas.ChatRequest(message="x" * 301, station="BT")
```

## 1.9. Báo cáo và merge (Chủ Nhật 01/11 – Thứ Hai 02/11)

1. `docs/sprint1_report.md` (1–2 trang): việc đã làm, bảng baseline 1.5, kết quả K1–K13, G1–G3, tiến độ thu thập, quyết định cho Sprint 2.
2. Chạy checklist mục 4.
3. Merge `week3-preprocess` vào `main`; tạo nhánh `week4-model`.

# 4. Nghiệm thu Sprint 1

| # | Hạng mục | Cách kiểm | Đạt khi | Trạng thái chạy thử 29/10 |
|---|----------|-----------|---------|---------------------------|
| N1 | Repo sạch | `git status` | Không file lạ; 1 lockfile web | Chưa làm (project thật) |
| N2 | Dữ liệu mở rộng | dòng N2 của `make compare-snapshot` | 2026-09 | Chưa crawl |
| N3 | Dữ liệu cũ không đổi | G2 | 0 cột lệch không giải thích được | Code đạt trên bản sao |
| N4 | Dữ liệu thô khóa | `make check-raw` | thoát 0 (manifest v2) | — |
| N5 | K1–K13 | `make check-dataset` | 10/10 OK | **Đạt** |
| N6 | Tập test bị chặn | `test_test_set_locked` | 585 dòng, max 2025-09 | **Đạt** |
| N7 | Tiền xử lý | `model_input_h*.csv`, `feature_list_h*.json` | đủ 3 + 3; 91/73 cột | **Đạt** |
| N8 | Baseline | `week3_baselines.csv` | 15 dòng; tuyến tính h1 ≥ Persistence h1 | **Đạt** (0,742 ≥ 0,612) |
| N9 | Luật chơi | `PREREGISTRATION.md` + tag `prereg-v1` | tồn tại | Chưa làm |
| N10 | Thu thập | `corpus_status` | tài liệu ≥ 15; nhãn ≥ 25 | 0 / 0 |
| N11 | Hợp đồng API | `test_schemas.py` | pass | **Đạt** |
| N12 | Số test | `make test` | 9 cũ + 9 preprocess + 6 evaluate + 3 schemas = **27** | **27 pass** |

```text
[ ] make check-raw thoát 0     [ ] make check-dataset 10/10 OK    [ ] make test: 27 pass
[ ] N1–N12 đạt, hoặc ghi phương án dự phòng
[ ] Tài liệu RAG: … / 60        [ ] Nhãn mặn: … / 100
[ ] docs/sprint1_report.md      [ ] tag prereg-v1      [ ] merge vào main
```

# 5. Phần nâng cao (có hộp thời gian)

| Nâng cao | Hộp thời gian | Cách làm | Giữ lại khi |
|----------|---------------|----------|-------------|
| Đặc trưng xu hướng/vùng | 3 giờ | `spei3 − spei3_lag1`, `spei3_mean13`, `spei3_dev`, `oni_trend3`; bật bằng khóa `extra_features` | BA CV h2 tăng ≥ 0,01 **và** val không giảm. *report_29 mục 4.4 đã thử: không đạt → mặc định tắt* |
| Mục tiêu phụ SPEI-1 | 1 giờ | nhãn `spei1(t+h)`, chỉ báo cáo | chạy xong |
| ARX theo mùa | 1 giờ | fit riêng mùa khô / mưa | RMSE mùa khô giảm |
| Nhật ký dữ liệu ngoài | 1 giờ | đã gộp vào `scripts/monthly.sh` (Sprint 4) | — |

**Không làm trong 4 tuần:** CHIRPS/IMERG, trung bình theo diện tích tỉnh, SEAS5 (FLOW M1 là hướng mở rộng v2), học sâu (FLOW M10: không khuyến nghị).

# 6. Phạm vi so với FLOW

| Hạng mục | FLOW yêu cầu | Kế hoạch 4 sprint | Ghi chú |
|----------|--------------|-------------------|---------|
| Kho tài liệu | ≥ 60 | Mục tiêu 60, tối thiểu 30 | Dưới 60 thì E4 bị trừ điểm, phải ghi rõ |
| Reranker | Có trong luồng truy hồi | Bật mặc định (`rag.rerank: true`), tắt được nếu thiếu RAM | Sprint cũ để "Could" → sửa theo FLOW |
| PostgreSQL + pgvector | 3 dịch vụ db, api, web | Sprint 4 dựng đủ 3 dịch vụ; API đọc CSV là phương án lùi | Sprint cũ bỏ DB → sửa theo FLOW 8.3 bước 2–3 |
| Mô hình mặn có học | Khi ≥ 150 nhãn (M7) | Chỉ làm nếu đủ nhãn | Như cũ |
| Holdout tiến 2025-10 → 2026-10 | Tầng 4 | Sprint 4 (`verify_forward.py`) | — |

# 7. Rủi ro Sprint 1 và cầu dao

| Rủi ro | Dấu hiệu | Hành động |
|--------|----------|-----------|
| G2 báo dữ liệu cũ đổi | `make compare-snapshot` thoát 1 | Dừng. Xem log G2: cột ERA5 → lỗi code hoặc ERA5T hiệu chỉnh (G1 sẽ báo cùng tháng); cột `q_*/oni*/dmi*` → G3. Nếu chốt dữ liệu mới làm chuẩn: chạy lại 1.4–1.5, ghi vào báo cáo |
| Open-Meteo 429 | `make fetch` lỗi | Chạy lại sau vài giờ (code bỏ qua khối đủ) |
| K10 lệch sau khi crawl | `make check-dataset` FAIL K10 | Kiểm `test_end` đã thêm chưa; K10 chỉ đếm trong phạm vi khóa |
| Trễ | 31/10 chưa có baseline | Bỏ 1.8 và mục 5; giữ 1.2 → 1.6 |

# 8. Bàn giao sang Sprint 2

Sprint 2 cần: 3 `model_input_h*.csv`, `time_series_folds(include_val=True)`, `evaluate.py`, `baseline.py` (Sprint 2 gọi lại `make_baselines` khi chấm test), `oof_baseline_h*.csv` (Climatology xác suất làm mốc RPSS trong CV), `PREREGISTRATION.md` + tag, `schemas.py`.

**Điều Sprint 2 phải biết từ baseline:** h1 có dư địa rõ (tuyến tính 0,742 CV); h2 tuyến tính đạt CV 0,607 nhưng **overfit theo giai đoạn** (val 0,486, train − CV 0,153) nên phải siết regularization và chọn theo trung bình 10 fold; h3 mọi baseline ≤ 0,43.

# Phụ lục A. Makefile đầy đủ cho cả 4 sprint

Thay toàn bộ `Makefile` bằng bản dưới (các target cũ giữ nguyên, thêm target của Sprint 1–4; target nào chưa có module thì chỉ báo lỗi khi gọi tới).

```makefile
PY ?= .venv/bin/python
RUN = PYTHONPATH=src $(PY) -m
MONTH ?= $(shell date -v-1m +%Y-%m 2>/dev/null || date -d "-1 month" +%Y-%m)

.PHONY: install fetch external validate build data test freeze-raw check-raw check-dataset \
        snapshot compare-snapshot preprocess baseline train calibrate select-test sri-thresholds freeze-model \
        check-model predict sri explain ingest rag-eval pregenerate api monthly verify-forward scorecard

install:
	$(PY) -m pip install -r requirements.txt

# ---------------------------------------------------------------- khối 1–4: dữ liệu
fetch:      ## tải ERA5 theo ngày cho 13 trạm (chạy lại được, bỏ qua khối đã đủ)
	$(RUN) mekong.ingestion.open_meteo

external:   ## ONI, DMI, lưu lượng Mekong (GloFAS)
	$(RUN) mekong.ingestion.external

validate:   ## kiểm tra data/interim, thoát 1 nếu còn ERROR
	$(RUN) mekong.quality.validate

build:      ## dataset tháng: SPEI, đặc trưng, nhãn
	$(RUN) mekong.features.build

data: fetch external validate build

test:
	$(PY) -m pytest -q

freeze-raw: ## ghi checksum dữ liệu thô
	$(RUN) mekong.quality.freeze

check-raw: ## kiểm tra dữ liệu thô không bị sửa
	$(RUN) mekong.quality.freeze --check

check-dataset: ## K3–K12 (FLOW mục 2)
	$(RUN) mekong.quality.dataset_checks

snapshot:   ## chụp dataset + dữ liệu ngoài TRƯỚC khi crawl thêm
	$(RUN) mekong.quality.snapshot --save

compare-snapshot: ## G1–G3: dữ liệu cũ không đổi
	$(RUN) mekong.quality.snapshot --compare

# ---------------------------------------------------------------- khối 5–8: mô hình, mặn
preprocess: ## model_input_h{1,2,3}.csv
	$(RUN) mekong.forecasting.preprocess

baseline:   ## 6 baseline trên CV 10 fold
	$(RUN) mekong.forecasting.baseline

train:      ## CV 10 fold các ứng viên FLOW 3.3, chọn theo OOF (ARGS="--quick" để chạy thử)
	$(RUN) mekong.forecasting.train $(ARGS)

calibrate:  ## hiệu chỉnh xác suất đầu phân loại trên OOF (sau train, trước select-test)
	$(RUN) mekong.forecasting.calibrate

select-test: ## fit train+val, chạy test MỘT lần (cần docs/PREREGISTRATION.md)
	$(RUN) mekong.forecasting.select --run-test

sri-thresholds: ## p60/p85 của SRI trên SPEI dự báo OOF (trước khi đóng băng)
	$(RUN) mekong.salinity.sri --thresholds

freeze-model: ## ghi models/FROZEN.sha256
	$(RUN) mekong.forecasting.frozen --write

check-model:
	$(RUN) mekong.forecasting.frozen --check

predict:    ## make predict MONTH=2026-10
	$(RUN) mekong.forecasting.predict --month $(MONTH) --allow-lag-fallback

sri:        ## salinity_risk.csv + salinity_risk_observed.csv
	$(RUN) mekong.salinity.sri

explain:
	$(RUN) mekong.forecasting.explain

# ---------------------------------------------------------------- khối 9–15: RAG, API, vận hành
ingest:
	$(RUN) mekong.rag.ingest

rag-eval:   ## ARGS="--no-llm" khi chỉnh để không tốn tiền
	$(RUN) mekong.rag.evaluate $(ARGS)

pregenerate:
	$(RUN) mekong.rag.pregenerate --month $(MONTH)

api:
	PYTHONPATH=src $(PY) -m uvicorn mekong.api.main:create_app --factory --reload --port 8000

monthly:    ## job hàng tháng (cron ngày 10): xem scripts/monthly.sh
	PY=$(PY) bash scripts/monthly.sh

verify-forward: ## tầng 4: holdout tiến bằng mô hình đóng băng
	$(RUN) mekong.forecasting.verify_forward

scorecard:
	$(RUN) mekong.quality.scorecard
```
