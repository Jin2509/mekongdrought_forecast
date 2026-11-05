---
title: "Flow hoàn chỉnh của đồ án"
subtitle: "Dự báo hạn hán bằng SPEI, cảnh báo mặn và hệ khuyến nghị cho ĐBSCL · cập nhật 29/10/2026"
---

# 0. Toàn cảnh

```
 NGUỒN DỮ LIỆU                 TẦNG DỮ LIỆU                   TẦNG MÔ HÌNH                    TẦNG ỨNG DỤNG
 ─────────────                 ────────────                   ────────────                    ─────────────
 ERA5 (Open-Meteo) ──┐
 13 trạm, 1991→nay   │   [1] crawl ─► [2] validate ─►     [5] preprocess ─► [6] baseline
 ONI, DMI (NOAA) ────┼─►     │            │                    │                 │
 GloFAS Kratie,      │       ▼            ▼                    ▼                 ▼
 Tân Châu (1997→) ───┘   [3] freeze ─► [4] build ───────► [7] mô hình hạn h1–h3 ──► [8] SRI mặn
                          SHA-256     dataset tháng           (phân loại + SPEI)        │
                                      5460 × 94                    │                    │
 Tài liệu khuyến cáo ─────────────────────────────────────►  [9] RAG (truy hồi lai) ◄───┤
 (Bộ, Sở NN&MT, SIWRR)                                             │                    │
                                                              [10] luật khuyến nghị ◄───┘
                                                                   │
                                          [11] PostgreSQL + pgvector ─► [12] FastAPI ─► [13] Web React
                                                                                         bản đồ, đồ thị,
                                          [14] job hàng tháng: crawl → build → dự báo    khuyến nghị
                                          [15] nghiệm thu: so dự báo với dữ liệu crawl về sau
```

Mỗi khối có **đầu vào, lệnh chạy, đầu ra và phép kiểm tra**. Khối sau chỉ chạy khi khối trước qua kiểm tra.

| Khối | Trạng thái 29/10/2026 | Code / lệnh |
|---|---|---|
| 1–4 Dữ liệu | **Xong**, đã kiểm nghiệm | `make fetch external validate freeze-raw build` |
| 5–7 Mô hình hạn | Chưa có code; đã đo thử BA (report_29) | `forecasting/` |
| 8 Mặn | Chưa có code; UI có bản JS `sri.js` | `salinity/` |
| 9–10 RAG, khuyến nghị | Chưa có code, kho tài liệu **0 file** | `rag/`, `services/` |
| 11–13 DB, API, Web | Web React có sẵn nhưng dùng mock; `docker-compose.yml` **rỗng** | `storage/`, `api/`, `website_ui/` |
| 14–15 Vận hành, nghiệm thu | Chưa | `Makefile`, CI |

# 1. Tầng dữ liệu (khối 1–4)

| Bước | Đầu vào | Lệnh | Đầu ra | Kiểm tra |
|---|---|---|---|---|
| 1. Crawl ERA5 | `config.yaml`: 13 trạm, 10 biến ngày, model `era5` cố định | `make fetch` | `data/raw/<ID>_daily_era5_<y0>_<y1>.csv` → `data/interim/<ID>_daily.csv` | `reports/grid_points.csv` không có 2 trạm trùng ô lưới |
| 1b. Dữ liệu ngoài | URL ONI, DMI, Flood API | `make external` | `data/external/oni.ascii.txt`, `dmi.had.long.data`, `discharge_daily.csv` | Lưu lượng có số liệu từ 1997 |
| 2. Validate | `data/interim/*` | `make validate` | `reports/validation_report.csv` | **0 ERROR**; WARN được đọc và giải thích |
| 3. Khóa dữ liệu thô | `data/raw`, 3 file ngoài | `make freeze-raw`, sau đó `make check-raw` | `data/MANIFEST.sha256` | 0 file đổi, 0 file mất |
| 4. Dựng dataset | interim + external | `make build` | `dataset_monthly_full.csv` (5460 × 94), `dataset_monthly_ml.csv` (4446 × 94), `reports/spei_sanity.csv` | Mục 2 |

**Các bước xử lý trong `build`:**

1. **Gộp tháng** (`aggregate.py`): tổng mưa, ET0, số ngày mưa, đợt khô dài nhất, nhiệt độ, số ngày nóng ≥ 35 °C, độ ẩm, gió chướng, độ ẩm đất 3 tầng. Tháng thiếu ngày ở đầu/cuối chuỗi bị bỏ; thiếu ở giữa chuỗi thành dòng NaN để chuỗi luôn liên tục.
2. **Cân bằng nước** D = P − ET0, sau đó tính **SPEI-1/3/6/12**. Phân phối log-logistic được fit bằng L-moments riêng cho từng tháng trên giai đoạn chuẩn 1991–2020.
3. **Đặc trưng ngoài:** ONI, DMI, lưu lượng Kratie/Tân Châu (trung bình, nhỏ nhất, dị thường), proxy triều thiên văn.
4. **Đặc trưng thời gian:** sin/cos tháng, cờ mùa khô, 14 biến × trễ 1–3 tháng, `oni_lag2/3`, `dmi_lag1`.
5. **Nhãn:** SPEI-3 của tháng t+1, t+2, t+3. Lớp: Hạn ≤ −1 < Bình thường < 1 ≤ Ẩm.
6. **Chia tập theo thời gian:** train 1997-04 → 2018-09 · val 2019 → 2021-09 · test 2022 → 2025-09. Ba tháng cuối train và cuối val là vùng đệm (`gap`).

**Vì sao tập ML bắt đầu ở 1997-04 và kết thúc ở 2025-09:** lưu lượng GloFAS chỉ có từ 1997 và cần thêm 3 tháng để có trễ; nhãn h3 cần 3 tháng sau. Dữ liệu 1991–1996 vẫn được dùng để hiệu chuẩn SPEI.

# 2. Kiểm nghiệm dataset

Chạy sau mỗi lần `make build`. Mọi dòng phải đạt; một dòng không đạt là dừng.

| # | Kiểm tra | Cách kiểm | Tiêu chí đạt | Kết quả 29/10 |
|---|---|---|---|---|
| K1 | Dữ liệu thô không bị sửa | `make check-raw` | 0 đổi, 0 mất | 94 file, đạt |
| K2 | Chất lượng ngày | `make validate` | 0 ERROR | 0 ERROR, 8 WARN |
| K3 | Kích thước | `len(full) == 13 × số tháng` | 5460 = 13 × 420 | Đạt |
| K4 | Khóa duy nhất | `duplicated(["station","date"]).sum()` | 0 | Đạt |
| K5 | Chuỗi tháng liên tục | khoảng cách giữa 2 tháng liền nhau ∈ [28, 31] ngày, từng trạm | Đúng cho 13 trạm | Đạt |
| K6 | Không thiếu giá trị | `dataset_monthly_ml.isna().sum().sum()` | 0 | Đạt |
| K7 | SPEI chuẩn hóa đúng | `reports/spei_sanity.csv` trên 1991–2020 | mean ∈ ±0,05; std ∈ [0,9; 1,1]; tỉ lệ SPEI ≤ −1 ∈ [0,10; 0,25] | Đạt |
| K8 | Nhãn đúng vị trí | `target_spei3_h{h}` dịch lùi h tháng phải bằng `spei3` | sai lệch = 0 | Đạt |
| K9 | Không rò rỉ | không có `oni`, `dmi` trễ 0 trong đặc trưng; vùng đệm ≥ horizon lớn nhất | Đúng | Đạt |
| K10 | Phân bố lớp | crosstab `split` × lớp h1 | train 579/2005/770; val 93/308/28; test 42/375/168 | Đạt |
| K11 | Tái lập được | build lại, so SHA-256 với bản trước | trùng từng byte | Đạt |
| K12 | Kiểm tra chéo vật lý | tương quan ET0 Penman-Monteith với Hargreaves | > 0 ở mọi trạm (BL thấp 0,33: ghi chú) | Đạt |
| K13 | Đơn vị test | `make test` | pass toàn bộ | 9/9 |

# 3. Mô hình dự báo hạn (khối 5–7)

## 3.1. Tiền xử lý (`forecasting/preprocess.py`)

1. Chặn test: chỉ lấy `date ≤ forecasting.test_end = 2025-09-01`, để dữ liệu crawl thêm không lọt vào test.
2. Bỏ cột định danh và cột rò rỉ, giữ **77 đặc trưng**.
3. Biến đổi chỉ học trên train: dị thường độ ẩm đất theo (trạm, tháng), `log`/`log1p` cho lưu lượng và cột đếm, chuẩn hóa. Bộ "linear" bỏ một vế của các cặp tương quan > 0,9.
4. Fold thời gian: với mỗi năm Y trong 2010–2018, học trên mọi tháng trước Y (trừ 3 tháng đệm), kiểm tra trên năm Y. Thêm val làm fold thứ 10.

## 3.2. Baseline (`forecasting/baseline.py`)

Climatology, Persistence, Damped persistence, ARX (Ridge 6 biến). Mô hình nào không vượt các baseline này thì không được dùng.

## 3.3. Mô hình (`forecasting/train.py`)

| Horizon | Cấu hình khuyến nghị (đo trong report_29) | CV BA | Val BA |
|---|---|---|---|
| h1 | Logistic `C≈0.01`, `class_weight="balanced"`; ensemble với HistGradientBoosting nông | 0,77–0,80 | 0,67–0,68 |
| h2 | Ensemble Ridge + HGB hồi quy SPEI, ngưỡng lớp tối ưu trên OOF | 0,70 | 0,59–0,62 |
| h3 | Logistic đơn giản + chỉnh bias lớp trên OOF | 0,59 | 0,455 |

Giới hạn chống overfit: cây `max_depth ≤ 6`, `min_samples_leaf ≥ 30`; Logistic `C ≤ 0.1`; loại cấu hình có BA train − BA CV > 0,15.

Mỗi mô hình xuất ra: xác suất 3 lớp, lớp dự báo, SPEI dự báo và khoảng q10–q90.

## 3.4. Chốt mô hình

1. Chọn cấu hình theo **trung bình OOF 10 fold**, không theo val.
2. Ghi `PREREGISTRATION.md`: chỉ số, ngưỡng, tiêu chí đạt. Tạo tag git `prereg-v1`.
3. Fit lại trên train + val, chạy test **một lần**, lưu `reports/week4_test_results.json` và `TEST_RUN.lock`.
4. Đóng băng: `shasum -a 256 models/* > models/FROZEN.sha256`, tag `model-v1`.

# 4. Chỉ số chính xác: thế nào là "đúng hơn 60% so với thực tế"

## 4.1. Vì sao không dùng accuracy thường

Khoảng 60–65% số mẫu thuộc lớp "Bình thường" (train 60%, test 64%). Một mô hình luôn đoán "Bình thường" đã có accuracy 60–64%, nhưng **không bao giờ báo được hạn**. Vì vậy "đúng 60%" phải được đo bằng chỉ số không bị lớp đông áp đảo.

## 4.2. Bộ chỉ số nghiệm thu

| Chỉ số | Ý nghĩa | Ngưỡng cam kết |
|---|---|---|
| **Balanced accuracy (BA)** | Trung bình tỉ lệ đoán đúng của **từng lớp** Hạn, Bình thường, Ẩm. Đoán bừa được 0,33 | **h1 ≥ 0,60; h2 ≥ 0,60** |
| **Recall lớp Hạn** | Trong các tháng hạn thật, mô hình báo đúng bao nhiêu | **h1 ≥ 0,60** |
| BA h3 so với baseline | h3 có ích hơn đoán theo quán tính hoặc theo khí hậu không | **h3 > Persistence và > Climatology** |
| Precision lớp Hạn | Trong các lần báo hạn, bao nhiêu lần đúng | Báo cáo, không đặt ngưỡng |
| RPSS | Chất lượng xác suất so với climatology | > 0 ở cả 3 horizon |
| Skill RMSE | `1 − RMSE_mô hình / RMSE_persistence` cho SPEI | > 0 |
| Độ phủ q10–q90 | Giá trị thật nằm trong khoảng dự báo | 70–90% |

**"So với thực tế"** nghĩa là: SPEI-3 tính lại từ dữ liệu ERA5 crawl về sau thời điểm dự báo, bằng đúng pipeline `build` với giai đoạn chuẩn 1991–2020 cố định. Thước đo không đổi theo thời gian, nên so sánh là hợp lệ.

## 4.3. Mức kỳ vọng trung thực (đo trên CV/val, ngày 29/10)

| Horizon | Khả năng đạt ngưỡng | Lý do |
|---|---|---|
| h1 | **Cao** | Nhãn đã quan trắc được 2/3; val 0,67 |
| h2 | **Trung bình – khá** | CV ≥ 0,68 nhưng val dao động 0,56–0,62 |
| h3 | Đạt "vượt baseline": trung bình. Đạt BA ≥ 0,60: **thấp** | Nhãn nằm hoàn toàn trong tương lai; cần dự báo mùa có r ≥ 0,8 mới chạm 0,60 |

Không đặt cam kết BA h3 ≥ 0,60. Chi tiết và số liệu ở `report_29.md` mục 7.

# 5. Phương án kiểm nghiệm độ chính xác

## 5.1. Năm tầng kiểm nghiệm

```
 Tầng 1  CV OOF 10 fold (2010–2021) ─ chọn mô hình, ngưỡng, đặc trưng
 Tầng 2  Val 2019–2021              ─ xác nhận, KHÔNG dùng để chọn lại
 Tầng 3  Test 2022-01 → 2025-09     ─ chạy MỘT lần sau khi đăng ký trước → số nghiệm thu chính
 Tầng 4  Holdout tiến 2025-10 → 2026-10 ─ dữ liệu crawl về SAU khi đóng băng mô hình
 Tầng 5  Dự báo live 10–11/2026    ─ lưu kèm dấu thời gian + mã băm trước khi có quan trắc
```

| Tầng | Số mẫu | Dùng để |
|---|---|---|
| 1. CV | khoảng 1800 dòng / 138 tháng kiểm tra (9 năm 2010–2018 + val) | Chọn cấu hình |
| 2. Val | 429 dòng / 33 tháng | Phát hiện overfit theo giai đoạn |
| 3. Test | 585 dòng / 45 tháng | **Chỉ số E1 chính thức** |
| 4. Holdout tiến | khoảng 143–169 dòng / 11–13 tháng | Xác nhận không suy giảm: kết quả phải nằm trong khoảng tin cậy của tầng 3 |
| 5. Live | 13 cặp h1 đến 31/12 | Minh chứng hệ thống chạy được thật, không dùng để kết luận thống kê |

## 5.2. Quy tắc tính và đọc kết quả

1. **Khoảng tin cậy 95%** bằng bootstrap **theo tháng**: lấy mẫu có hoàn lại các tháng, giữ nguyên 13 trạm của tháng đó. Không bootstrap theo dòng, vì 13 trạm cùng tháng tương quan mạnh.
2. **So sánh theo cặp** với từng baseline: hiệu số BA (mô hình − baseline) kèm khoảng tin cậy. Khoảng không chứa 0 thì mới kết luận "tốt hơn".
3. **Theo nhóm:** theo mùa (khô 12–5 / mưa 6–11), vùng (ven biển / nội đồng), từng trạm. Mô hình đạt tổng thể nhưng thất bại ở mùa khô vùng ven biển là chưa đạt về nghiệp vụ.
4. **Ma trận nhầm lẫn** cho từng horizon. Đặc biệt chú ý số lần báo "Ẩm" khi thực tế là "Hạn".
5. **Phát hiện overfit:** khoảng chênh train − CV và CV − val; cờ đỏ nếu > 0,15.

## 5.3. Kiểm nghiệm với dữ liệu mới (tầng 4–5)

1. Trước khi crawl: chặn test (`test_end`), chụp snapshot dataset cũ, đóng băng mô hình.
2. Đổi `period.end: auto`, chạy `make fetch external validate build`.
3. Ba phép kiểm dữ liệu cũ không đổi: ERA5 cũ trùng khớp; dataset ≤ 2025-09 trùng khớp; ONI/DMI/lưu lượng chỉ ghi nhận thay đổi.
4. Sinh dự báo cho các tháng phát hành mới **bằng mô hình đã đóng băng** (kiểm tra `FROZEN.sha256` trước). So với SPEI-3 quan trắc, tính bộ chỉ số ở 4.2.
5. Lưu ý: 2–3 tháng gần nhất của ERA5 là bản sơ bộ (ERA5T). Chấm lại các tháng này vào tháng 2/2027.

# 6. Cảnh báo mặn (khối 8)

```
SRI(tỉnh, t+h) = hệ_số_vùng × [ 0,4·(−z(q_TC_anom)) + 0,3·(−SPEI3 dự báo t+h)
                              + 0,2·z(gió chướng)   + 0,1·z(biên độ triều) ]
hệ_số_vùng = 1,0 ven biển | 0,5 nội đồng ; SRI = 0 khi tháng đích thuộc mùa mưa (6–11)
Mức: Thấp < p60 ≤ Trung bình < p85 ≤ Cao   (phân vị tính trên SPEI dự báo OOF)
```

| Kiểm nghiệm | Tiêu chí |
|---|---|
| Đủ phạm vi | 13 tỉnh × mọi tháng từ 2019 × h1–h3 |
| Định tính | Mùa khô 2016 và 2020, tháng 2–4, 5 tỉnh ven biển (BT, TV, ST, BL, CM): ≥ 80% ô ở mức Cao |
| Định lượng (khi có ≥ 150 nhãn mặn) | ROC-AUC ≥ 0,75 cho P(mặn > 4‰); leave-one-season-out |
| Độc lập | Mùa khô 2024 và 2025–2026 dùng để kiểm tra, không dùng để chỉnh |

Nhãn mặn được thu từ bản tin SIWRR và báo cáo tỉnh vào `data/external/salinity_observations_template.csv`. Việc thu nhãn bắt đầu ngay, song song với mô hình.

# 7. Hệ khuyến nghị (khối 9–10)

## 7.1. Luồng xử lý

```
 dự báo hạn (p_drought h1–h3) ─┐
 mức SRI h1–h3 ────────────────┼─► [luật tất định] ─► danh sách hành động (ưu tiên Cao/TB/Thấp)
 cây/con của tỉnh (agri_profile)┤        │ mỗi hành động có 1 truy vấn
 tháng phát hành, thời vụ ──────┘        ▼
                              [truy hồi lai] BM25 top-20 + bge-m3 top-20
                                         → Reciprocal Rank Fusion → reranker → top-5 đoạn
                                         (lọc theo tỉnh; < 3 đoạn thì nới sang tài liệu cấp vùng)
                                         ▼
                              [Claude API, citations bật] → giải thích có trích dẫn nguyên văn
                                         ▼  điểm truy hồi thấp → TỪ CHỐI, không bịa
                              khuyến nghị theo tỉnh × cây/con × tháng, kèm nguồn
```

**Nguyên tắc:** quyết định "nên làm gì" do **luật** đưa ra (kiểm thử được, tái lập được). LLM chỉ **giải thích và dẫn nguồn**. Như vậy khuyến nghị không phụ thuộc vào việc LLM có trả lời đúng hay không.

## 7.2. Ví dụ luật

| Điều kiện | Hành động | Ưu tiên |
|---|---|---|
| Tỉnh trồng sầu riêng, SRI h1 ≥ Trung bình, tháng 1–4 | Trữ nước ngọt, đo độ mặn trước khi tưới (ngưỡng hại 0,5‰) | Cao |
| Tỉnh trồng lúa, p_drought h2 ≥ 0,5, tháng 10–11 | Xuống giống Đông Xuân sớm, chọn giống chịu mặn | Cao |
| Tỉnh nuôi tôm, SRI h1 Cao | Theo dõi độ mặn ao, tránh vượt 25‰ | Trung bình |

Ngưỡng chịu mặn lấy từ `data/external/agri_profile.yaml`; cần đối chiếu với khuyến cáo chính thức trước khi đưa vào báo cáo.

## 7.3. Kiểm nghiệm

| Hạng mục | Cách đo | Ngưỡng |
|---|---|---|
| Kho tài liệu | `manifest.csv` | ≥ 60 tài liệu, phủ 13 tỉnh và 6 nhóm cây/con |
| Truy hồi | Bộ 40 câu hỏi soạn từ kho thực có, chấm tay | Hit@5 ≥ 0,8 |
| Trích dẫn | Đoạn trích có thật trong tài liệu và đúng ý | ≥ 90% câu trả lời |
| Từ chối | 5 câu ngoài phạm vi kho | Từ chối đúng ≥ 4/5 |
| Luật | pytest: mỗi luật có 1 test kích hoạt và 1 test không kích hoạt | 100% pass |

# 8. Website (khối 11–14)

## 8.1. Kiến trúc

```
 ┌──────────── docker compose ──────────────────────────────────────────┐
 │  db: PostgreSQL 16 + pgvector                                         │
 │      bảng monthly_features, forecasts, salinity_risk, chunks(vector)  │
 │  api: FastAPI (Python, dùng lại src/mekong)                           │
 │  web: React + Vite + ECharts (website_ui, build tĩnh, phục vụ qua nginx)│
 └───────────────────────────────────────────────────────────────────────┘
        ▲ job hàng tháng (cron / GitHub Actions): crawl → build → dự báo → ghi DB
```

## 8.2. API cho giao diện

| Endpoint | Trả về | Dùng ở component |
|---|---|---|
| `GET /forecast?month=&h=` | Lớp, xác suất, SPEI dự báo, q10–q90 cho 13 trạm | `MapView`, `DetailPanel` |
| `GET /history?station=` | Chuỗi SPEI quan trắc và dự báo | `charts/` |
| `GET /salinity?month=&h=` | Mức SRI theo tỉnh | `MapView` |
| `GET /advice?province=&crop=&month=` | Hành động + giải thích có trích dẫn | `AdvicePage` |
| `GET /metrics` | BA, recall, ma trận nhầm lẫn, khoảng tin cậy, bảng baseline | `ModelPage` |
| `GET /explain?station=&h=&month=` | Đóng góp của từng đặc trưng (SHAP) | `DetailPanel` |

## 8.3. Các bước xây dựng

1. **API chỉ đọc CSV trước:** đọc thẳng `reports/*.csv` kết quả mô hình. Thay `website_ui/src/api/mock.js` bằng lời gọi API thật, giữ nguyên dạng dữ liệu mock trả về để không phải sửa component.
2. Thêm DB khi API đã ổn định; nếu trễ tiến độ thì deploy luôn bản đọc CSV.
3. Viết `docker-compose.yml` (**hiện đang rỗng**) với 3 dịch vụ db, api, web.
4. CI GitHub Actions: `make test` + build web trên mỗi lần push.
5. Deploy lên máy chủ có HTTPS (ví dụ VPS + Caddy). Deploy một bản tối thiểu sớm, đến cuối kỳ chỉ còn cập nhật.
6. Giao diện bắt buộc: bản đồ 13 tỉnh (cũ) / 6 tỉnh-thành (2025) tô theo mức hạn và mặn; có Hoàng Sa, Trường Sa; hiển thị rõ "tháng phát hành"; 6 đồ thị dựng từ đầu ra thật.

## 8.4. Kiểm nghiệm website

| Hạng mục | Tiêu chí |
|---|---|
| Không còn mock | `grep -r "mock" website_ui/src` chỉ còn trong test |
| 3 luồng chính | Xem bản đồ → chọn tỉnh → xem chi tiết; xem khuyến nghị; xem chỉ số mô hình |
| Deploy | `docker compose up` dựng đủ 3 dịch vụ; URL HTTPS truy cập được |
| Vận hành | Job tháng chạy thành công ít nhất 1 lần, có log |

# 9. Cách mở rộng mô hình

Xếp theo **tác động / công sức**. Mỗi mở rộng phải qua cùng quy trình kiểm nghiệm ở mục 5. Mô hình mới là `model-v2`, đóng băng riêng và không ghi đè v1.

| # | Mở rộng | Lợi ích | Công sức | Điều kiện để giữ lại |
|---|---|---|---|---|
| M1 | **Dự báo mùa SEAS5/C3S** (hindcast từ 1993) làm đặc trưng | Nguồn thông tin mới duy nhất cho h2, h3 | Trung bình (cần tài khoản CDS) | Tương quan hindcast với D thật r ≥ 0,6; BA CV h2 tăng ≥ 0,01 và val không giảm |
| M2 | **Mô hình xác suất chung** (NGBoost / Quantile Regression Forest) | Lớp, xác suất, khoảng q10–q90 nhất quán từ 1 phân phối | Trung bình | RPSS ≥ bản hiện tại; độ phủ 70–90% |
| M3 | **Hồi quy thứ tự** cho 3 lớp | Tôn trọng thứ tự Hạn < BT < Ẩm, ít tham số | Thấp | BA CV không giảm |
| M4 | **Boosting có ràng buộc đơn điệu** (SPEI trễ, độ ẩm đất dương; ONI âm) | Hợp lý vật lý, ít overfit, dễ bảo vệ | Thấp | Khoảng chênh train − CV < 0,1 |
| M5 | **Gộp horizon** (horizon là một đặc trưng) | Gấp 3 lượng dữ liệu cho mỗi mô hình | Thấp | BA h2, h3 không giảm |
| M6 | **Mở rộng không gian:** chuyển từ 13 điểm sang lưới ERA5 0,25° toàn vùng | Bản đồ mịn, thêm mẫu | Cao (crawl lớn) | Chỉ làm sau khi v1 ổn định |
| M7 | **Mô hình mặn có học** khi đủ ≥ 150 nhãn | Thay trọng số SRI chọn tay bằng trọng số học | Trung bình | ROC-AUC ≥ 0,75, leave-one-season-out |
| M8 | **Trạm đo mặt đất** (nếu xin được số liệu KTTV) | Kiểm chứng độc lập với ERA5 | Phụ thuộc nguồn | Chỉ dùng để nghiệm thu, không để huấn luyện |
| M9 | **Chỉ số mở rộng:** SPEI-6 cho hạn nông nghiệp, SPI so sánh | Phục vụ thêm nhu cầu | Thấp | Đăng ký trước, báo cáo tách riêng khỏi E1 |
| M10 | **Học sâu** (LSTM/TCN) | — | Cao | **Không khuyến nghị** với khoảng 258 tháng độc lập; chỉ thử khi có M6 |

**Quy tắc vận hành khi mở rộng:**

1. Không huấn luyện lại mô hình đang nghiệm thu. Mọi thay đổi thành phiên bản mới, có tag git và `FROZEN.sha256` riêng.
2. Theo dõi trôi dữ liệu hàng tháng: tần suất "Hạn" dự báo so với climatology theo mùa; phân bố đặc trưng so với train. Lệch kéo dài 3 tháng thì xem xét huấn luyện lại.
3. Huấn luyện lại định kỳ (ví dụ mỗi năm sau mùa khô) trên toàn bộ dữ liệu, giữ nguyên giai đoạn chuẩn SPEI 1991–2020.

# 10. Lịch và cổng kiểm tra

| Tuần | Khối | Cổng phải qua |
|---|---|---|
| 3 (đến 02/11) | 5, 6; bắt đầu thu tài liệu RAG và nhãn mặn | K1–K13 đạt; có `model_input_h*.csv`; bảng baseline; `PREREGISTRATION.md` |
| 4 | 7; test một lần; đóng băng `model-v1` | BA h1 ≥ 0,60, recall Hạn h1 ≥ 0,60 trên test |
| 5 | 8; CI | Kiểm tra định tính mặn ≥ 80% |
| 6 | 9, 10 | Hit@5 ≥ 0,8; trích dẫn ≥ 90% |
| 7–8 | 11–14 | `docker compose up`; URL HTTPS; job tháng chạy |
| 10–12 | 15 | Holdout tiến nằm trong khoảng tin cậy của test; báo cáo cuối kỳ |
