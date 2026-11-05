# Báo cáo rà soát ngày 29/10/2026

Nhánh `week3-preprocess`. Phạm vi: rà soát logic code hiện có, đánh giá dataset/đặc trưng, kiểm tra balanced accuracy (BA) theo mục tiêu E1 (BA ≥ 0,60). Chỉ sửa **file đã có code**; không tạo module mới trong `src/` (thư mục `forecasting/`, `salinity/`, `rag/`… vẫn chỉ có `__init__.py`).

## 1. Tóm tắt

| Hạng mục | Kết luận |
|---|---|
| Code | 2 lỗi logic tiềm ẩn đã sửa (lệch tháng khi thiếu dữ liệu giữa chuỗi; giữ nhầm dữ liệu cũ khi gộp khối). Dọn `freeze.py`. Thêm 2 test → **9/9 test pass**. |
| Dataset | Bảng hoàn chỉnh: **4446 dòng × 94 cột** (ML), khóa `(station, date)` duy nhất, 0 NaN, chuỗi tháng liên tục. Dựng lại sau khi sửa code: **trùng khớp từng byte** với bản cũ. `make check-raw`: 94 file, 0 đổi. |
| Đặc trưng | 77 đặc trưng thô, đủ cho bài toán dự báo SPEI-3 và cảnh báo mặn theo yêu cầu đồ án. Bộ đặc trưng bổ sung (xu hướng, vùng, ONI) **đã thử và không cải thiện** → không thêm. |
| BA ≥ 0,60 | **h1: đạt** (val 0,667, recall Hạn 0,76). **h2: sát ngưỡng, chưa chắc chắn** (CV 0,64–0,68, val 0,56–0,62). **h3: không đạt** (val ≈ 0,37–0,40). |
| Overfit | Có, rõ nhất ở Random Forest cấu hình rộng (train − CV tới 0,31–0,43). Siết regularization giảm khoảng chênh xuống 0,04–0,17 và **tăng** BA CV. |
| Phương án h1–h3 (mục 7) | h1 giữ ≥ 0,60 là chắc chắn. h2 đạt 0,60 là khả thi với ensemble + ngưỡng tối ưu trên OOF + huấn luyện lại trên train+val. **h3 ≥ 0,60 không khả thi một cách trung thực** với dữ liệu quan trắc; khuyến nghị giữ tiêu chí "h3 vượt baseline" (đang đạt sát: 0,455 so với 0,431) và bổ sung dự báo mùa SEAS5. |
| Toàn đồ án (mục 8) | E1 ước tính 26–30/30 điểm. Rủi ro lớn nhất nằm ở **RAG (25%) và mặn (15%)**: kho tài liệu và nhãn mặn hiện đều **0 bản ghi**. |

## 2. Rà soát code

### 2.1. Lỗi đã sửa

| # | File | Lỗi | Hậu quả | Cách sửa |
|---|---|---|---|---|
| L1 | [src/mekong/features/aggregate.py](src/mekong/features/aggregate.py) `monthly_station` | Tháng thiếu ngày bị **xóa dòng**. Nhưng SPEI dùng `rolling(scale)` và lag/nhãn dùng `groupby().shift(k)`, đều tính theo **số dòng**, không theo lịch. | Nếu một tháng giữa chuỗi bị thiếu (API lỗi, ERA5T hiệu chỉnh…), mọi SPEI, lag và **nhãn** sau đó lệch 1 tháng mà không có cảnh báo nào; nhãn `target_*_h1` có thể thành nhãn h2. | Sau khi bỏ tháng thiếu, `reindex` về dải tháng liên tục: tháng thiếu ở giữa thành dòng NaN (bị loại khỏi tập ML), tháng dở dang ở cuối vẫn bị bỏ như cũ. |
| L2 | [src/mekong/ingestion/open_meteo.py](src/mekong/ingestion/open_meteo.py) `_read_blocks` | `drop_duplicates("date")` giữ bản **đầu tiên**. Khi `period.end: auto` sang năm mới, khối `_2026_2026.csv` (cũ) và `_2026_2027.csv` (mới) cùng tồn tại. | Giữ số liệu ERA5T sơ bộ cũ của năm 2026 thay vì bản tải sau. Sẽ xảy ra từ 2027 khi chạy job hàng tháng. | `keep="last"`: file xếp sau theo tên là khối tải sau. |
| L3 | [src/mekong/quality/freeze.py](src/mekong/quality/freeze.py) | Docstring bị cụt ("trước khi thực hiện."), thiếu khoảng trắng, cuối file có dòng trống chứa khoảng trắng. | Không ảnh hưởng chạy; khó đọc. | Viết lại docstring có hướng dẫn chạy, chuẩn hóa định dạng. Logic không đổi. |

Test mới trong [tests/test_features.py](tests/test_features.py):

- `test_monthly_station_keeps_months_contiguous`: tháng 3 thiếu 3 ngày → vẫn giữ dòng (NaN), tháng 5 dở dang → bỏ. Code cũ fail test này.
- `test_read_blocks_prefers_later_block`: khối tải sau thắng. Code cũ fail test này.

### 2.2. Đã kiểm tra, đúng

- **SPEI** (`spei.py`): công thức L-moments và CDF của phân phối GLO khớp Hosking (1997); xử lý đúng ngoài miền xác định. Trên giai đoạn chuẩn 1991–2020: mean ∈ [−0,005; 0,009], std ∈ [0,975; 0,989], tỉ lệ SPEI ≤ −1 ∈ [0,16; 0,22]. Đạt.
- **Nhãn**: `target_spei3_h{h}` đúng bằng `spei3` dịch lên h tháng theo từng trạm (đã kiểm tra sai lệch = 0).
- **Rò rỉ thời gian**: ONI chỉ dùng trễ ≥ 2, DMI trễ ≥ 1; `oni`, `dmi` (trễ 0) nằm trong `forecasting.leak_cols`. Khoảng đệm 3 tháng cuối train/val đúng bằng horizon tối đa.
- **ONI** gán vào tháng giữa (DJF → tháng 1 cùng năm `YR`), đúng quy ước CPC. **DMI** lọc giá trị khuyết −9999.
- **Hargreaves**, gió chướng (`sin(hướng)` > 0 = gió từ hướng Đông), proxy triều: đúng công thức.
- `validate`: 0 ERROR, 8 WARN (nhiệt độ lặp 5–6 ngày, 1 ngày mưa > 150 mm ở BL); chấp nhận được với ERA5.

### 2.3. Ghi nhận, chưa sửa (cần quyết định hoặc thuộc sprint sau)

| # | Vấn đề | Lý do chưa sửa / khuyến nghị |
|---|---|---|
| G1 | Giai đoạn chuẩn SPEI (1991–2020) và dị thường lưu lượng (1997–2020) **chồng lên tập val 2019–2020**. | Là chuẩn WMO; ảnh hưởng chỉ ở tham số phân phối, không phải giá trị tương lai. Đổi sẽ làm đổi toàn bộ nhãn và số mẫu đã chốt. Ghi vào báo cáo đồ án như một giới hạn. |
| G2 | `oni_lag1` (TB tháng t−2..t) thực ra **đã biết** khi phát hành dự báo cuối tháng t; code dùng trễ ≥ 2 là thận trọng quá mức. | Không phải lỗi. Đã thử thêm `oni_lag1` (mục 4.4): không cải thiện. Giữ nguyên. |
| G3 | `assign_split` không có cận trên cho test → khi kéo dữ liệu tới 2026, test tự phình ra. | Roadmap 1.2 đã lên kế hoạch `forecasting.test_end: "2025-09-01"` và lọc trong `preprocess.load_ml`. **Phải làm trước khi đổi `period.end: auto`.** |
| G4 | `Makefile` khai báo `.PHONY: preprocess baseline` nhưng chưa có target. | Sẽ có khi tạo `forecasting/preprocess.py`, `baseline.py` (Sprint 1, mục 1.3–1.4). |
| G5 | 104 file `*_soil_era5_*` trong `data/raw` không được code nào dùng. | Đã xác nhận `grep soil_era5 src/` không có kết quả; có thể chuyển sang `data/_archive/` theo roadmap 1.1. |

## 3. Dataset

### 3.1. Cấu trúc

| File | Dòng × cột | Phạm vi | Ghi chú |
|---|---|---|---|
| `data/processed/dataset_monthly_full.csv` | 5460 × 94 | 1991-01 → 2025-12, 13 trạm × 420 tháng | Cho EDA; có NaN hợp lệ ở đầu chuỗi (SPEI-k cần k tháng, GloFAS từ 1997) |
| `data/processed/dataset_monthly_ml.csv` | **4446 × 94** | 1997-04 → 2025-09, 13 trạm × 342 tháng | Bảng ML: **0 NaN**, 0 dòng trùng `(station, date)`, mọi trạm liên tục từng tháng |

Mỗi **record** = 1 trạm × 1 tháng phát hành `t`. Cột chia thành: định danh (`date`, `station`, `split`), thông tin trạm (`province`, `province_2025`, `lat`, `lon`, `coastal`), 77 đặc trưng, 6 cột nhãn (`target_spei3_h{1,2,3}`, `target_drought_h{1,2,3}`), và các cột bị loại khi học (`month`, `et0_hg_sum`, `oni`, `dmi`).

Kết luận: dataset **đã là một bảng hoàn chỉnh** (cột, dòng, khóa rõ ràng, không thiếu, tái lập được từ dữ liệu thô đã khóa SHA-256).

### 3.2. Chia tập và phân bố lớp (h1)

| Tập | Thời gian | Dòng | Hạn (≤ −1) | Bình thường | Ẩm (≥ 1) |
|---|---|---|---|---|---|
| train | 1997-04 → 2018-09 | 3354 | 579 (17%) | 2005 | 770 |
| gap | cuối 2018, cuối 2021 | 78 | 0 | 48 | 30 |
| val | 2019-01 → 2021-09 | 429 | 93 (22%) | 308 | 28 |
| test | 2022-01 → 2025-09 | 585 | 42 (7%) | 375 | 168 |

Khớp số liệu nghiệm thu ở SPRINT1 mục 1.3. Lưu ý: test chỉ có **42 mẫu Hạn** (chủ yếu 2024), nên recall Hạn trên test sẽ dao động lớn.

### 3.3. Đặc trưng (77)

| Nhóm | Số cột | Cột |
|---|---|---|
| Khí tượng tháng t | 16 | `precip_sum`, `rain_days`, `dry_spell_max`, `et0_sum`, `D`, `tmax_mean`, `tmax_max`, `tmin_mean`, `hot_days`, `rh_mean`, `wind_mean`, `easterly_wind`, `easterly_days`, `sm_0_7`, `sm_7_28`, `sm_28_100` |
| Chỉ số hạn | 4 | `spei1`, `spei3`, `spei6`, `spei12` |
| Thủy văn Mekong | 6 | `q_KR_*`, `q_TC_*` (mean, min, anom) |
| Triều, vùng | 3 | `tide_amp_max`, `tide_amp_mean`, `coastal` |
| Mùa | 3 | `month_sin`, `month_cos`, `dry_season` |
| Trễ 1–3 tháng | 42 | 14 biến × 3 trễ |
| Khí hậu lớn | 3 | `oni_lag2`, `oni_lag3`, `dmi_lag1` |

**Đánh giá theo yêu cầu đồ án:** đủ các nhóm mà E1 (dự báo SPEI-3) và C (cảnh báo mặn: lưu lượng, triều, gió chướng, vùng ven biển) cần. Thiếu duy nhất là **thông tin về tương lai** cho h2–h3 (dự báo mùa SEAS5/NMME, roadmap CT2); quan trắc quá khứ đã gần hết giá trị cho h3 (xem mục 4).

## 4. Balanced accuracy

### 4.1. Phương pháp

- Script tạm ngoài repo (không thêm file vào dự án). Nhãn 3 lớp: Hạn ≤ −1 < Bình thường < 1 ≤ Ẩm.
- **CV**: 9 fold rolling-origin 2010–2018, đệm 3 tháng (đúng `cv_test_years`, `cv_gap_months`). **Val**: fit trên toàn train, đánh giá 2019-01 → 2021-09.
- **Không chạm tập test**: roadmap (K9, mục 1.5) yêu cầu đăng ký trước chỉ số rồi mới chạy test một lần; xem test lúc này sẽ làm mất giá trị của E1.
- Đặc trưng: "linear" 59 cột (bỏ `linear_drop` + trễ, chuẩn hóa); "tree" 77 cột + one-hot trạm. Chưa có biến đổi dị thường ẩm đất / log của A6, nên số cột khác bản 73/91 của roadmap.

### 4.2. Kết quả (mô hình tốt nhất sau khi siết regularization)

| h | Mô hình | Train BA | CV BA | Recall Hạn (CV) | **Val BA** | Recall Hạn (val) | Train − CV |
|---|---|---|---|---|---|---|---|
| 1 | Logistic `C=0.01`, balanced | 0,817 | 0,773 | 0,866 | **0,667** | 0,763 | 0,044 |
| 1 | Logistic `C=0.03` | 0,837 | 0,758 | 0,819 | **0,687** | 0,720 | 0,079 |
| 2 | Logistic `C=0.01` | 0,757 | 0,683 | 0,845 | **0,556** | 0,570 | 0,074 |
| 2 | RF `depth=4, leaf=50` | 0,810 | 0,636 | 0,669 | **0,623** | 0,699 | 0,174 |
| 3 | Logistic `C=0.03` | 0,684 | 0,544 | 0,561 | **0,395** | 0,215 | 0,140 |
| 3 | RF `depth=4, leaf=50` | 0,774 | 0,546 | 0,601 | **0,366** | 0,269 | 0,228 |

Baseline trên val (để so): Climatology 0,333 ở cả 3 horizon; Persistence 0,569 / 0,509 / 0,431; ARX (Ridge 6 biến) 0,477 / 0,402 / 0,333.

Khoảng tin cậy 95% của val BA (bootstrap theo tháng, 1000 lần):

| h | Logistic `C=0.01` | RF `depth=4, leaf=50` |
|---|---|---|
| 1 | 0,667 [0,512; 0,773] | 0,563 [0,433; 0,676] |
| 2 | 0,556 [0,448; 0,662] | 0,623 [0,505; 0,714] |
| 3 | 0,380 [0,220; 0,512] | 0,366 [0,227; 0,494] |

### 4.3. Overfit và sai lệch

Cấu hình ban đầu (Logistic `C=0.1`; RF `depth=8, leaf=15`):

| h | Logistic train − CV | RF train − CV | RF train BA |
|---|---|---|---|
| 1 | 0,117 | 0,208 | 0,926 |
| 2 | 0,143 | 0,314 | 0,915 |
| 3 | 0,159 | 0,430 | 0,901 |

RF học thuộc train (BA ≈ 0,9) nhưng CV chỉ 0,47–0,72. Siết lại (Logistic `C=0.01`; RF `depth=4, leaf=50`) **vừa giảm khoảng chênh vừa tăng CV** (h1 Logistic 0,731 → 0,773; h2 0,647 → 0,683). Khuyến nghị cho Sprint 2: không dùng `max_depth > 6` hay `min_samples_leaf < 30` với ~258 tháng độc lập; tìm siêu tham số trong vùng này.

Khoảng chênh CV → val (h2 Logistic: 0,683 → 0,556) phần lớn do **val quá ngắn** (33 tháng, gần như chỉ một đợt hạn 2019–2020, 28 mẫu Ẩm): khoảng tin cậy rộng ±0,10. Không nên chọn mô hình chỉ theo val; dùng CV làm tiêu chí chính như roadmap CT7.

### 4.4. Thử đặc trưng bổ sung

Đã thử thêm 6 cột theo SPRINT1 mục 4 / CT2: `spei3_diff1`, `spei1_diff1`, `spei3_mean13`, `spei3_dev`, `oni_lag1`, `oni_trend3`.

| h | Logistic CV BA (gốc → thêm) | Logistic val BA (gốc → thêm) |
|---|---|---|
| 1 | 0,731 → 0,727 | 0,658 → 0,665 |
| 2 | 0,647 → 0,640 | 0,565 → 0,488 |
| 3 | 0,558 → 0,610 | 0,367 → 0,310 |

Không đạt tiêu chí "BA CV h2 tăng ≥ 0,01" → **không đưa vào `build.py`**, giữ hợp đồng 77 đặc trưng.

### 4.5. Kết luận về mục tiêu ≥ 60%

- **h1: đạt** BA ≥ 0,60 và recall Hạn ≥ 0,60 trên cả CV và val, vượt Persistence rõ rệt (0,667 so với 0,569).
- **h2: chưa chắc chắn.** CV đạt (0,64–0,68) nhưng val dao động 0,56–0,62, khoảng tin cậy chứa 0,60. Đây là horizon quyết định E1; nên kích hoạt phương án R1 (ROADMAP_TONGTHE mục 12) và cân nhắc đặc trưng dự báo mùa (CT2).
- **h3: không đạt 0,60**, nhưng E1 chỉ yêu cầu h3 vượt Persistence và Climatology: hiện **chưa vượt Persistence trên val** (0,395 so với 0,431).
- Không có dấu hiệu sai lệch do rò rỉ: ARX/Persistence trên val thấp hơn CV đúng như kỳ vọng khi có biến động khí hậu, không có mô hình nào cao bất thường.

## 5. Danh sách file đã sửa

| File | Thay đổi |
|---|---|
| `src/mekong/features/aggregate.py` | L1: giữ chuỗi tháng liên tục |
| `src/mekong/ingestion/open_meteo.py` | L2: `keep="last"` khi gộp khối |
| `src/mekong/quality/freeze.py` | L3: docstring, định dạng |
| `tests/test_features.py` | +2 test (L1, L2); tổng 9 test |
| `report_29.md` | Báo cáo này |

Kiểm tra sau khi sửa: `make test` 9/9 pass; `make validate` 0 ERROR; `make build` cho `dataset_monthly_full.csv`, `dataset_monthly_ml.csv`, `spei_sanity.csv` **trùng SHA-256** với bản trước khi sửa; `make check-raw` 94 file, 0 đổi.

## 6. Việc nên làm tiếp

1. Thêm `forecasting.test_end` trước khi đổi `period.end: auto` (G3).
2. Viết `PREREGISTRATION.md` (mục 1.5) rồi mới chạy test một lần.
3. Tạo `forecasting/preprocess.py` và `baseline.py` theo SPRINT1 1.3–1.4; dùng vùng regularization ở mục 4.3.
4. Ưu tiên cải thiện h2: đặc trưng dự báo mùa (SEAS5) thay vì thêm biến trễ.

Thứ tự đầy đủ, có hạn chót, nằm ở mục 8.3.

## 7. Đánh giá tình hình và phương án đạt BA ≥ 0,60 cho h1, h2, h3

Mọi số trong mục này: tinh chỉnh **chỉ trên OOF của CV 2010–2018**, rồi áp nguyên cấu hình lên val 2019-01 → 2021-09. Không dùng tập test. Script nằm ngoài repo (`improve.py`, `seas2.py` trong thư mục scratchpad của phiên làm việc).

### 7.1. Vì sao h1 dễ, h3 khó: đây là giới hạn vật lý, không phải lỗi mô hình

Nhãn là SPEI-3 của tháng t+h, tức tổng cân bằng nước D của **3 tháng kết thúc ở t+h**. Lúc phát hành dự báo (cuối tháng t), phần nhãn đã quan trắc được:

| Horizon | Các tháng trong nhãn | Đã quan trắc | Persistence BA (CV) |
|---|---|---|---|
| h1 | t−1, t, t+1 | 2/3 | 0,670 |
| h2 | t, t+1, t+2 | 1/3 | 0,506 |
| h3 | t+1, t+2, t+3 | **0/3** | 0,391 |

Ở h3, toàn bộ nhãn nằm trong tương lai. Thông tin dự báo chỉ còn đến từ (a) quán tính đất/sông, (b) ENSO/IOD, (c) mùa. Cả ba đều yếu ở ĐBSCL trong mùa mưa. Tập val còn khác train: tự tương quan trễ 3 tháng của SPEI-3 là 0,32 ở train nhưng chỉ **0,11 ở val**, nên mô hình học trên 1997–2018 chuyển sang 2019–2021 bị hụt.

### 7.2. Kết quả các phương án đã thử

| Phương án | h1 CV / val | h2 CV / val | h3 CV / val |
|---|---|---|---|
| A. Logistic `C=0.01` (đối chứng) | 0,773 / **0,667** | 0,683 / 0,556 | 0,542 / 0,380 |
| B. A + chỉnh bias lớp tối ưu BA trên OOF | 0,773 / **0,667** | 0,683 / 0,556 | 0,586 / **0,455** |
| C. + ENSO dài (`oni_lag1/4/6`, xu hướng, tương tác mùa) + SPEI vùng | 0,771 / 0,661 | 0,666 / 0,507 | 0,645 / 0,297 |
| D. Ridge hồi quy SPEI + ngưỡng tối ưu | 0,799 / 0,621 | 0,716 / 0,490 | 0,679 / 0,195 |
| E. HistGradientBoosting nông + ngưỡng | 0,774 / **0,683** | 0,675 / **0,620** | 0,546 / 0,424 |
| F. Ensemble (D + E) + ngưỡng | 0,799 / **0,673** | 0,702 / 0,593 | 0,602 / 0,340 |
| G. Đổi nhãn sang SPEI-6 (đổi bài toán) | 0,823 / 0,913 | 0,793 / **0,608** | 0,719 / 0,496 |
| H. Nhị phân Hạn / không Hạn (đổi bài toán) | 0,857 / 0,812 | 0,788 / **0,674** | 0,747 / 0,410 |
| *Baseline Persistence (val)* | *0,569* | *0,509* | *0,431* |

Đọc bảng:

- **h1**: mọi phương án đều ≥ 0,60 trên val. Không cần thêm gì; chỉ cần chọn mô hình ổn định (A hoặc F).
- **h2**: E (0,620) và F (0,593) quanh ngưỡng; CV đều ≥ 0,67. Chọn theo CV, không theo val.
- **h3**: CV tăng khi thêm đặc trưng (C, D: 0,65–0,68) nhưng val **giảm mạnh** (0,20–0,30). Đây chính là overfit theo giai đoạn: mô hình bám vào quan hệ ENSO–hạn của 1997–2018 mà 2019–2021 không lặp lại. Phương án duy nhất **vượt Persistence trên val** là B (0,455).
- G, H tăng BA nhưng là **đổi định nghĩa bài toán**. Chỉ được dùng nếu ghi vào `PREREGISTRATION.md` trước khi xem test và giải thích lý do nghiệp vụ. Kể cả vậy, h3 vẫn dưới 0,50.

### 7.3. Dự báo mùa (SEAS5) giúp được bao nhiêu? Mô phỏng mức trần

Repo chưa có dữ liệu SEAS5. Để biết có đáng tải hay không, mình mô phỏng một "dự báo mùa" có tương quan r với cân bằng nước D thật của các tháng tương lai. Sai số được cho gần như chung cho cả vùng, như dự báo mùa thật, rồi lấy trung bình 5 lần chạy.

| r | h1 val BA | h2 val BA | h3 val BA | h3 val (chỉ dùng dự báo mùa + mùa) |
|---|---|---|---|---|
| 0,0 | 0,577 | 0,480 | 0,232 | — |
| 0,3 | 0,591 | 0,509 | 0,290 | — |
| 0,5 | 0,600 | 0,548 | 0,384 | 0,397 |
| 0,7 | 0,629 | 0,618 | 0,471 | 0,540 |
| 1,0 (biết trước tương lai) | — | — | — | 0,817 |

(Mô phỏng dùng mô hình 10 biến nên mức nền thấp hơn bảng 7.2; chỉ nên so **chênh lệch theo r**.)

Kết luận: dự báo mùa là nguồn thông tin mới **duy nhất** đẩy được h2, h3. Nhưng để h3 chạm 0,60 cần tương quan khoảng **r ≥ 0,8** với cân bằng nước 3 tháng tới. Mức này rất cao với dự báo mưa mùa ở vùng nhiệt đới. Phải **đo r thật** của hindcast SEAS5 (có từ 1993) tại 13 trạm trước khi đầu tư.

### 7.4. Phương án khuyến nghị cho từng horizon

| Horizon | Mục tiêu cam kết | Phương án (làm theo thứ tự) | Mức khả quan |
|---|---|---|---|
| **h1** | BA ≥ 0,60, recall Hạn ≥ 0,60 | 1) Logistic `C≈0.01`, `class_weight="balanced"`. 2) Ensemble với HGB nông (`max_depth=3`, `min_samples_leaf=50`). 3) Hiệu chỉnh xác suất (Platt) trên OOF. | **Cao**: val 0,667–0,683, CV 0,77–0,80, khoảng tin cậy dưới 0,51 |
| **h2** | BA ≥ 0,60 | 1) Ensemble Ridge + HGB, ngưỡng lớp tối ưu trên OOF (F). 2) Thêm val làm fold 10 (CT4), chọn cấu hình theo **trung bình 10 fold**. 3) **Fit lại trên train + val** trước khi chạy test: thêm đợt hạn 2019–2020 vào dữ liệu học. 4) Tải SEAS5, chỉ thêm nếu r đo được ≥ 0,6. 5) Thử hồi quy thứ tự / dự báo phân phối (CT3). | **Trung bình – khá**: CV 0,68–0,70; val 0,59–0,62 |
| **h3** | Vượt Persistence **và** Climatology (đúng tiêu chí E1 hiện hành); bổ sung RPSS > 0 | 1) Logistic đơn giản + chỉnh bias (B). **Không** thêm đặc trưng nếu val không tăng. 2) Báo cáo xác suất (RPSS) thay vì chỉ lớp. 3) SEAS5 nếu r ≥ 0,6. 4) Trình bày h3 là "dự báo xu hướng", kèm phân tích giới hạn ở 7.1. | **Trung bình** cho tiêu chí vượt baseline (0,455 so với 0,431, cách biệt mỏng); **thấp** cho BA ≥ 0,60 |

**Không khuyến nghị** đặt mục tiêu BA h3 ≥ 0,60. Muốn đạt con số đó với dữ liệu hiện có thì chỉ có cách tinh chỉnh nhiều lần trên val/test, hoặc đổi định nghĩa nhãn sau khi đã thấy kết quả. Cả hai đều là overfit và sẽ khó bảo vệ trước hội đồng. Một h3 trung thực "vượt baseline, kèm phân tích giới hạn" có giá trị khoa học cao hơn.

### 7.5. Quy tắc chống overfit và sai lệch (áp dụng cho Sprint 2)

1. Chọn mô hình, siêu tham số, ngưỡng, đặc trưng **chỉ theo OOF** (9–10 fold). Val chỉ để xác nhận, test chạy **một lần**.
2. Ghi lại **khoảng chênh train − CV** cho mọi mô hình; loại cấu hình có chênh > 0,15.
3. Random Forest / boosting: `max_depth ≤ 6`, `min_samples_leaf ≥ 30`; Logistic `C ≤ 0.1`.
4. Thêm đặc trưng chỉ khi BA CV tăng ≥ 0,01 **và** val không giảm (mục 4.4 cho thấy hai điều này có thể ngược nhau).
5. Báo cáo BA kèm khoảng tin cậy 95% bootstrap theo tháng; một kết quả "≥ 0,60" mà cận dưới < 0,50 phải được nêu rõ.
6. Luôn đặt mô hình cạnh Persistence, Damped persistence, ARX, Climatology trong cùng bảng.

## 8. Phương án tăng mức độ thành công của toàn đồ án

Đồ án: *Dự báo hạn hán thông qua chỉ số SPEI và cảnh báo mặn kèm hệ khuyến nghị cho Đồng bằng sông Cửu Long*. Thang điểm theo ROADMAP_TONGTHE mục 2 và 10.6.

### 8.1. Ước tính hiện tại theo scorecard

| Tiêu chí | Trọng số | Hiện trạng đo được | Điểm ước tính | Ghi chú |
|---|---|---|---|---|
| E1 Dự báo hạn | 30 | h1 đạt cả BA và recall; h2 quanh 0,60; h3 vượt baseline sát nút | **26 – 30** | Theo công thức 10.6: 0,35 + 0,25 + (0,125 – 0,25) + 0,15 |
| C Cảnh báo mặn | 15 | Chưa có code; `salinity_observations_template.csv` chỉ có tiêu đề (0 nhãn) | 0 → **13** khả thi | 85% điểm C (S1, S2, kiểm tra định tính 2016/2020) **không cần nhãn** |
| E4 RAG + khuyến nghị | 25 | `data/knowledge/manifest.csv` rỗng (0 tài liệu) | 0 → 15–25 | Rủi ro lớn nhất: phụ thuộc thời gian thu thập tài liệu |
| E2 Giao diện | 15 | Có `website_ui`, còn dữ liệu mock | 0 → 15 | Chỉ cần nối API thật |
| E3 Deploy | 15 | Có `docker-compose.yml`, chưa CI, chưa URL public | 0 → 15 | Kỹ thuật thuần, rủi ro thấp |

E1 gần như đã chắc. **Điểm tổng phụ thuộc chủ yếu vào C và E4**, tức 40% số điểm, mà cả hai hiện đều chưa có dữ liệu đầu vào.

### 8.2. Phương án theo từng tiêu chí

**E1 Dự báo hạn**: theo mục 7.4. Thêm một việc rẻ: hiển thị **xác suất** 3 lớp và khoảng q10–q90 trên UI. Như vậy h3 vẫn hữu ích ngay cả khi BA thấp.

**C Cảnh báo mặn (không chờ nhãn)**

1. Dựng chỉ số nguy cơ mặn (SRI) theo luật từ các đặc trưng **đã có**: SPEI dự báo, `q_TC_anom`, `q_KR_anom` (trễ 1–2 tháng), `tide_amp_max`, `easterly_wind`, `coastal`. Ngưỡng p60/p85 tính trên SPEI dự báo OOF (CT5).
2. Kiểm tra định tính: mùa khô 2016 và 2020, 5 tỉnh ven biển, tháng 2–4 phải ở mức Cao. Riêng phần này đã chiếm 50% điểm C.
3. Song song, thu nhãn mặn từ bản tin của Viện Khoa học Thủy lợi miền Nam và báo cáo tỉnh (2016, 2020, 2024). Có ≥ 150 nhãn thì thêm Logistic có ràng buộc dấu; chưa đủ thì ghi rõ giới hạn (roadmap mục 12).

**E4 RAG và khuyến nghị (ưu tiên cao nhất về thời gian)**

1. Bắt đầu thu tài liệu **ngay tuần này**, mục tiêu 30 tài liệu trước cuối Week 4. Ưu tiên tài liệu cấp vùng (khuyến cáo thời vụ, ứng phó hạn mặn của Bộ NN&PTNT, các Sở NN tỉnh), vì một tài liệu phục vụ được nhiều tỉnh.
2. Giới hạn phạm vi khuyến nghị ở 6 nhóm cây/con chính đã có trong `agri_profile.yaml`.
3. Truy hồi lai BM25 + embedding. Bắt buộc trích dẫn nguồn và từ chối khi điểm truy hồi thấp: 2 tiêu chí này chiếm 50% điểm E4 và dễ đạt bằng luật.
4. Soạn bộ 40 câu hỏi **từ chính kho tài liệu thực có**, không soạn trước.

**E2, E3 Giao diện và deploy**

1. API chỉ đọc CSV kết quả (bỏ qua DB nếu trễ tiến độ, theo roadmap mục 12), thay toàn bộ mock.
2. GitHub Actions chạy `make test` trên mỗi push. Đây là việc nhỏ, có thể làm ngay.
3. Deploy sớm một bản tối thiểu, chưa cần đủ tính năng. Đến Week 8 sẽ chỉ còn việc cập nhật, không phải lần deploy đầu tiên.

### 8.3. Thứ tự ưu tiên đề xuất

| Tuần | Việc | Tác động lên điểm |
|---|---|---|
| Week 3 (đến 02/11) | `test_end`, `PREREGISTRATION.md` (ghi định nghĩa E1 cho h3 = vượt baseline + RPSS), `preprocess.py`, `baseline.py`; **bắt đầu thu tài liệu RAG và nhãn mặn** | Khóa E1, mở đường cho C và E4 |
| Week 4 | Mô hình theo 7.4 (ensemble, ngưỡng OOF, fold 10, fit lại train+val); chạy test **một lần**; thử tải hindcast SEAS5 và đo r | E1: 26 → 30 |
| Week 5 | SRI theo luật + kiểm tra định tính 2016/2020; CI GitHub Actions | C: 0 → ~13; một phần E3 |
| Week 6 | RAG: truy hồi lai, trích dẫn, từ chối, bộ 40 câu | E4: 0 → 15–25 |
| Week 7–8 | Nối API thật vào UI, deploy HTTPS, job hàng tháng | E2 + E3: 0 → 30 |

### 8.4. Kết luận

- **h1 ≥ 0,60**: khả quan cao, đã đạt trên val.
- **h2 ≥ 0,60**: khả thi nếu làm đủ 4 bước ở 7.4. Nên báo cáo kèm khoảng tin cậy.
- **h3 ≥ 0,60**: không khả quan với dữ liệu hiện có; chỉ có thể nếu dự báo mùa đạt r ≥ 0,8. Hướng an toàn và trung thực là giữ tiêu chí "vượt baseline", cộng thêm đánh giá xác suất.
- Phần quyết định mức thành công của đồ án nằm ở **RAG và cảnh báo mặn**. Thu tài liệu và nhãn cần bắt đầu song song ngay, không đợi xong mô hình.
