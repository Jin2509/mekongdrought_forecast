---
title: "ROADMAP TỔNG THỂ: MekoDrought"
subtitle: "Dự báo hạn hán bằng SPEI, cảnh báo nguy cơ mặn và hệ khuyến nghị RAG cho Đồng bằng sông Cửu Long. Hiện trạng, vấn đề, luồng thực hiện, phương án cải tiến và kiểm nghiệm"
date: "Cập nhật 27/10/2026 · Giai đoạn 26/10/2026 – 31/12/2026 · Nhánh week3-preprocess"
---

# Hướng dẫn đọc {-}

Tài liệu này gộp hai nguồn thành một roadmap hoàn chỉnh:

- **Kế hoạch triển khai** `docs/ROADMAP_WEEK3.md` (lập 26/10/2026, đã cập nhật 27/10/2026). Giữ nguyên số mục **1–13** và mã bước **A2–A11, B1–B6, C1–C5, D1–D6, E1–E3, F1–F3**, vì code và lệnh trong tài liệu tham chiếu tới chúng.
- **Bản rà soát** ngày 27/10/2026. Các mục phân tích mang mã **PT** (Phần I). Các phương án cải tiến mang mã **CT** (Phần III).

| Phần | Nội dung | Trả lời câu hỏi |
|------------------------|------------------------|------------------------|
| I. Hiện trạng và vấn đề | Hiện trạng, mục tiêu, kết quả rà soát PT1–PT4, trạng thái sửa PT5 | Dự án đang ở đâu, vướng gì? |
| II. Luồng thực hiện | Lịch 6 tuần, quy ước, giai đoạn A → F kèm code đề xuất, rủi ro, checklist | Làm gì, theo thứ tự nào, kiểm tra ra sao? |
| III. Phương án cải tiến | CT1–CT8 (dữ liệu → giải thuật → nghiệm thu → vận hành), CT9 lịch điều chỉnh, CT10 danh sách sửa | Làm sao để mô hình tốt và đáng tin hơn? |
| IV. Kiểm nghiệm và nghiệm thu | Kiểm nghiệm dataset, chỉ số, scorecard (mục 10); nghiệm thu trên dữ liệu crawl mới đến 31/12/2026 (mục 11) | Sau đồ án, chứng minh mức độ thành công thế nào? |

**Quy ước:**

- Mọi đoạn code ở Phần II và IV là **code đề xuất**, chưa có trong project. Chép vào đúng file đã ghi, chạy lệnh "Kiểm tra", rồi mới sang bước sau.
- Khi một bước ở Phần II mâu thuẫn với phương án CT ở Phần III, **Phần II là kế hoạch gốc** và CT là đề xuất thay thế. Chọn phương án nào thì ghi vào `docs/weekN_report.md`.
- Nhãn **[Đã sửa 27/10]** đánh dấu vấn đề đã xử lý trong repo. Chi tiết xem PT5.

\newpage

# Phần I. Hiện trạng và các vấn đề đang gặp

## 1. Hiện trạng tại 26/10/2026

| Hạng mục | Module / file | Trạng thái |
|------------------------|------------------------|------------------------|
| Thu thập ERA5 13 trạm, ONI, DMI, lưu lượng | `ingestion/open_meteo.py`, `ingestion/external.py` | Xong |
| Kiểm tra chất lượng dữ liệu thô | `quality/validate.py` → `reports/validation_report.csv` | Xong |
| Khóa dữ liệu thô (SHA-256) | `quality/freeze.py`, `data/MANIFEST.sha256` | Xong |
| SPEI-1/3/6/12, đặc trưng, nhãn h1–h3, chia tập | `features/*.py` → `dataset_monthly_full.csv`, `dataset_monthly_ml.csv` (4446 × 94) | Xong |
| Tham số tiền xử lý | `config.yaml` → mục `forecasting:` | Xong |
| Tiền xử lý A4–A10, baseline A11 | `forecasting/` | **Chưa có code** (chỉ có `__init__.py`) |
| Mô hình hạn (B) | `forecasting/`, `models/` | **Chưa có**; `models/` rỗng |
| Nhãn mặn | `data/external/salinity_observations_template.csv` | **0 quan sát** (chỉ có header) |
| Kho tài liệu RAG | `data/knowledge/manifest.csv` | **0 tài liệu** (chỉ có header) |
| Cảnh báo mặn (C), RAG (D), API (E) | `salinity/`, `rag/`, `services/`, `api/`, `storage/` | **Chưa có code** |
| Giao diện | `website_ui/` (React + Vite + Leaflet + ECharts) | **Xong bản xem trước**, đang chạy bằng `src/api/mock.js` |
| Deploy | `docker-compose.yml` | Còn rỗng |
| Test | `tests/test_features.py` | 7 test (5 gốc + 2 test `period.end`, thêm 27/10) |

**Ba việc phải bắt đầu ngay trong Week 3** (dù code thuộc tuần sau): thu thập **tài liệu RAG** (≥ 60 file), thu thập **nhãn mặn** (≥ 150 quan sát), và chạy **baseline sạch A11** để biết sớm h2 có đạt hay không.

## 2. Mục tiêu và tiêu chí nghiệm thu

| # | Mục tiêu | Tiêu chí đo được (Definition of Done) | Trọng số |
|----|------------------------|------------------------|------------------------|
| E1 | Dự báo hạn đúng > 60% | Trên test 2022-01 → 2025-09: **BA ≥ 0,60 ở h1 và h2**; **recall lớp Hạn ≥ 0,60 ở h1**; h3 có BA **cao hơn cả Persistence lẫn Climatology** | 30% |
| C | Cảnh báo nguy cơ mặn | `salinity_risk.csv` đủ 13 tỉnh × mọi tháng từ 2019 × h1–h3; ≥ 80% ô kiểm tra định tính (2016, 2020: tháng 2–4, 5 tỉnh ven biển) ở mức Cao; nếu có ≥ 150 nhãn: ROC-AUC ≥ 0,75 | 15% |
| E4 | RAG + khuyến nghị | Khuyến nghị theo tỉnh × cây/con × tháng; bộ 40 câu hỏi: **Hit@5 ≥ 0,8**, **≥ 90% câu trả lời có trích dẫn đúng nguồn**, từ chối đúng ≥ 4/5 câu ngoài kho; mỗi luật có test kích hoạt và không kích hoạt | 25% |
| E2 | Giao diện trực quan | Bản đồ 13 tỉnh / 6 tỉnh-thành tô theo mức hạn và mặn; 6 đồ thị dựng từ **đầu ra thật** (không còn mock); hiển thị Hoàng Sa, Trường Sa | 15% |
| E3 | Chạy được và deploy được | `docker compose up` dựng đủ DB + API + web; URL public HTTPS; CI chạy test tự động; job cập nhật hàng tháng | 15% |
| E5 | Thuật toán ML rõ ràng | Danh sách cố định ở 6.1; mọi mô hình cùng cách chia tập và cùng bộ chỉ số | Điều kiện bắt buộc (không tính điểm) |

**Mức độ thành công ước tính hiện tại: 70%** (xem `week3_report.md`, mục 9). **Mục tiêu khi kết thúc: ≥ 80%**. Cách đo lại con số này bằng kết quả thật nằm ở **mục 10.6**.

## Tóm tắt rà soát

Tài liệu này rà soát `docs/ROADMAP_WEEK3.md` (2.524 dòng, lập ngày 26/10/2026). Mọi nhận định được **đối chiếu trực tiếp với code và cấu hình hiện có** trong repo (`config.yaml`, `src/mekong/features/*`, `src/mekong/quality/freeze.py`, `Makefile`, `.gitignore`, `website_ui/src/api/mock.js`, `data/external/agri_profile.yaml`) và với tài liệu Claude API hiện hành. Code đề xuất trong roadmap chưa được tạo trong project, nên các lỗi ở phần đó là lỗi **sẽ xảy ra** nếu chép nguyên văn.

**Đánh giá chung.** Roadmap được thiết kế kỷ luật: chia tập theo thời gian, khóa tập test, đóng băng mô hình bằng SHA-256, có baseline và khoảng tin cậy. Tuy nhiên có **4 nhóm vấn đề** cần sửa trước khi bắt đầu giai đoạn B:

1. **Một số giả định phương pháp không đúng với dữ liệu thật.** Phân bố lớp Hạn lệch mạnh giữa val và test. Nhãn SPEI-3 ở h1 trùng 2/3 thông tin đã biết. Hiệu chỉnh xác suất và ngưỡng τ được học trên một tập val nhỏ và không đại diện.
2. **Flow vận hành và nghiệm thu có mâu thuẫn về thời điểm.** Dữ liệu 2025-10 → 2026-09 **đã tồn tại** trước ngày đóng băng mô hình. Job hàng tháng sẽ không tải được dữ liệu mới vì `period.end` cố định là 2025. Bước chụp snapshot dữ liệu cũ được đặt sau lần crawl đầu tiên.
3. **Lệch giữa roadmap và trạng thái repo.** `.gitignore` đang bỏ qua mọi file `*.md` và `*.pdf`, nên chính roadmap tuần 3 và báo cáo tuần 3 chưa được git theo dõi. Thư mục web có cả `package-lock.json` lẫn `pnpm-lock.yaml`.
4. **Khối lượng và rủi ro hạ tầng bị ước lượng thấp.** Thu thập tay 150 nhãn mặn và 60 tài liệu. Hai mô hình bge-m3 và bge-reranker-v2-m3 cần khoảng 5–8 GB RAM trên VPS. Endpoint chat công khai gọi LLM trả phí mà không có giới hạn tần suất.

**Mười vấn đề ưu tiên cao nhất:**

| # | Vấn đề | Mức độ | Mục |
|----|------------------------|--------|----|
| 1 | Val có 21,7% mẫu Hạn, test chỉ 7,2%: τ và isotonic học trên val sẽ lệch khi áp lên test | Cao | PT3.1 **[Đã sửa 27/10]** |
| 2 | Nhãn SPEI-3 ở h1 đã biết 2/3 tại tháng t: BA h1 cao chủ yếu nhờ quán tính, không phải năng lực dự báo | Cao | PT3.2 |
| 3 | Bộ phân loại (bản đồ) và bộ hồi quy (đồ thị) là hai mô hình riêng, có thể cho kết luận trái nhau | Cao | PT3.4 |
| 4 | T2 ghi "dữ liệu chưa tồn tại lúc chốt mô hình" là sai: 2025-10 → 2026-09 đã có trước 08/11/2026 **[Đã sửa 27/10]** | Cao | PT2.3 |
| 5 | `make monthly` không tải được tháng mới vì `period.end: 2025` **[Đã sửa một phần 27/10]** | Cao | PT2.2 |
| 6 | Mô hình vận hành năm 2026 chỉ học dữ liệu đến 2018 (phân loại) hoặc 2021 (hồi quy) | Trung bình | PT3.5 |
| 7 | Ngưỡng SRI p60/p85 tính trên SPEI quan trắc, nhưng vận hành dùng SPEI dự báo (bị co về 0) nên mức "Cao" sẽ hiếm hơn thực tế | Trung bình | PT3.7 |
| 8 | `.gitignore` chặn `*.md`, `*.pdf`; lỗi chính tả `nodeedon_modules/`; `*.joblib` không bị chặn **[Đã sửa 27/10]** | Trung bình | PT2.2 |
| 9 | Sắp xếp `[q10, reg, q90]` trong `predict.py` có thể thay `spei_pred` bằng một phân vị và không khớp cách tính độ phủ ở `select.py` | Trung bình | PT3.4 |
| 10 | Tham chiếu chéo sai: "kế hoạch dự phòng B7 (mục 11)" không tồn tại; phương án dự phòng thật nằm ở mục 12 **[Đã sửa 27/10]** | Thấp | PT2.1 |

**Khuyến nghị tóm tắt.** (a) Thay val/test cố định bằng **đánh giá rolling-origin** nhiều năm, giữ một holdout khóa. (b) Hiệu chỉnh xác suất và chọn τ trên **dự báo out-of-fold** của CV thay vì trên val. (c) Dùng **một mô hình xác suất duy nhất** cho SPEI-3, rồi suy ra lớp và khoảng tin cậy từ đó. (d) Bổ sung **dự báo mùa (C3S/SEAS5, NMME) và lưu lượng thượng nguồn** để h2, h3 có thông tin mới. (e) Sửa flow vận hành và nghiệm thu theo lịch ở CT9 và danh sách sửa ở CT10.

## PT1. Phạm vi và cách rà soát

| Hạng mục | Nội dung đã đọc / kiểm tra |
|------------------------|------------------------|
| Tài liệu | `docs/ROADMAP_WEEK3.md` toàn văn (mục 1–13); đối chiếu `ROADMAP_6_TUAN.md` (các hàm A4–A10), `week3_report.md` |
| Code đã có | `features/build.py`, `spei.py`, `aggregate.py`, `external.py`; `quality/freeze.py`; `ingestion/open_meteo.py`; `tests/test_features.py` |
| Cấu hình | `config.yaml` (period, split, features, forecasting), `Makefile`, `.gitignore`, `requirements*.txt` |
| Dữ liệu | `data/raw` (195 file), `data/MANIFEST.sha256` (94 dòng), header `dataset_monthly_ml.csv`, `agri_profile.yaml` |
| Giao diện | `website_ui/package.json`, `src/api/mock.js` (hàm `rules`), `src/lib/aggregate.js` |
| API LLM | Tham số Claude API trong D4 (citations, `output_config.effort`, `fallbacks`, bỏ `temperature`) |

Số liệu dùng trong phân tích lấy từ chính roadmap và khớp với cấu hình:

| Tập | Thời gian | Số dòng | Số tháng | Hạn / BT / Ẩm (h1) | Tỉ lệ Hạn |
|--------|------------------------|--------|--------|------------------------|--------|
| Train | 1997 → 2018 (trừ đệm) | 3.354 | 258 | 579 / 2.005 / 770 | 17,3% |
| Val | 2019 → 2021 (trừ đệm) | 429 | 33 | 93 / 308 / 28 | 21,7% |
| Test | 2022-01 → 2025-09 | 585 | 45 | 42 / 375 / 168 | 7,2% |

## PT2. Mâu thuẫn trong flow và lệch giữa roadmap với repo

### PT2.1. Mâu thuẫn nội bộ tài liệu

| # | Chỗ mâu thuẫn | Vì sao là vấn đề | Đề xuất sửa |
|----|------------------------|------------------------|------------------------|
| M1 | Mục 3: "Không qua cổng thì … xử lý theo mục 11". A11: "kế hoạch dự phòng **B7 (mục 11)**". B3–B4: "các bước dự phòng ở mục 11". Checklist mục 13 cũng ghi "mục 11" | Mục 11 là **nghiệm thu**. Phương án dự phòng nằm ở **mục 12**. Không có bước B7 nào | Đổi toàn bộ thành "mục 12"; đặt tên các phương án dự phòng là R1–R6 để tham chiếu **[Đã sửa 27/10]** |
| M2 | Bảng T2 (11.2): "Mô hình có từng thấy? Không: dữ liệu **chưa tồn tại** lúc chốt mô hình" | Ngày chốt là 08/11/2026. Lúc đó ERA5 đã có đến khoảng cuối 10/2026. Dữ liệu tồn tại nhưng **chưa được tải về** | Gọi T2 là **"holdout ngoài thời gian (out-of-time)"**. Chỉ T3 (phát hành 2026-10, 2026-11) mới là dự báo tiến thật **[Đã sửa 27/10]** |
| M3 | 11.5 đặt bước chụp `data/_snapshot_2025` vào 08/12. Nhưng 11.7 và lịch 11.10 crawl dữ liệu 2026 lần đầu vào **10/11** | Sau 10/11, `dataset_monthly_full.csv` và 3 file ngoài đã bị ghi đè. Kiểm tra G2, G3 không còn bản gốc để so | Chuyển bước chụp snapshot và bước sửa `period.end` lên **trước 10/11** **[Đã sửa 27/10]** |
| M4 | Checklist tuần: "`make check-raw` thoát 0". Nhưng từ 10/11 đến 08/12, ONI, DMI, lưu lượng đã đổi mà `freeze-raw` chỉ chạy sau G1–G5 (08/12) | Checklist các tuần 6–8 chắc chắn báo lỗi | Chạy `freeze-raw` ngay sau lần crawl 10/11 (sau khi kiểm G1–G3), ghi rõ là manifest v2 **[Đã sửa 27/10]** |
| M5 | Mục 2 ghi E1 là "Dự báo hạn đúng > 60%". Mục 11.9 giải thích không dùng một con số "% đúng" duy nhất | Người đọc báo cáo hiểu "đúng 60%" là accuracy. Với 66% mẫu là Bình thường, accuracy 60% còn kém hơn đoán hằng số | Đổi tên E1 thành "Balanced accuracy ≥ 0,60 và recall Hạn ≥ 0,60" ngay từ mục 2 |
| M6 | B3: mô hình phân loại **không fit lại** trên train + val. B4 lưu chính mô hình đó làm mô hình vận hành (B6, 11.3) | Mô hình dự báo năm 2026 chỉ học đến 2018 và bỏ qua đợt hạn mặn lịch sử 2019–2020 | Xem PT3.5: hiệu chỉnh trên OOF của CV rồi fit lại trên toàn bộ dữ liệu đến trước test |
| M7 | A10 yêu cầu "chép **toàn văn** mục A10 của `ROADMAP_6_TUAN.md`". File đó định nghĩa `to_class`, `select_features`, `build_preprocessor`… **hai lần** (dòng ~289 và ~649) | Dễ chép nhầm bản cũ. B-code import `to_class`, `split_frames`, `time_series_folds`, nên chỉ cần lệch chữ ký là lỗi | Chép code A4–A10 vào repo ngay trong tuần 3, xóa bản trùng khỏi tài liệu cũ, chỉ để roadmap trỏ tới file `.py` |
| M8 | C2: mức mặn **Thấp < 1‰**. D5: luật sầu riêng chỉ kích hoạt khi mức **Cao**. `agri_profile.yaml`: sầu riêng bị hại từ **0,5‰** | Một tháng mặn 0,8‰ được xếp "Thấp" và không có khuyến nghị nào, trong khi sầu riêng đã bị hại | Khuyến nghị theo ngưỡng của từng cây, không theo 3 mức chung. Hoặc ước lượng P(độ mặn > ngưỡng cây) |
| M9 | B5 tính SHAP trên **mô hình hồi quy**. Bản đồ và luật khuyến nghị dùng **lớp của bộ phân loại** | Người dùng thấy tỉnh tô màu "Hạn" nhưng biểu đồ SHAP giải thích một mô hình khác, có thể dự báo SPEI > −1 | Dùng một mô hình xác suất chung (CT3), hoặc ghi rõ trên UI "giải thích giá trị SPEI-3 dự báo" |
| M10 | Mục 2 dùng ước lượng thành công 70% của `week3_report.md` mục 9. Ước lượng đó dựa trên thử nghiệm khả thi **còn rò rỉ ONI/DMI**: h1 BA 0,69, h2 BA 0,614 | Sau khi bỏ rò rỉ, h2 rất có thể rơi xuống dưới 0,60. Khi đó khả năng đạt E1 (60%) và con số 70% đều bị đánh giá quá cao | Chạy lại ước lượng ngay sau A11 sạch; từ tuần 4 thay hẳn bằng scorecard đo thật |

### PT2.2. Lệch giữa roadmap và trạng thái repo

| # | Thực tế trong repo | Ảnh hưởng | Sửa |
|----|------------------------|------------------------|------------------------|
| R1 | `.gitignore` có dòng `*.md` và `*.pdf`. `git ls-files` không có `docs/ROADMAP_WEEK3.md`, `docs/week3_report.md` | Roadmap tuần 3, báo cáo tuần 3 và mọi báo cáo sau **không được version**. Mất máy là mất tài liệu | Bỏ hai dòng đó. Nếu muốn bỏ qua PDF dựng tự động, chỉ ghi `reports/**/*.pdf` **[Đã sửa 27/10]** |
| R2 | `.gitignore` có `nodeedon_modules/` (sai chính tả) | `website_ui/node_modules` chưa bị commit nhưng chỉ cần `git add .` là lọt vào | Sửa thành `node_modules/` **[Đã sửa 27/10]** |
| R3 | `.gitignore` chặn `models/*.pkl`, `*.h5`… nhưng **không chặn `*.joblib`** | Random Forest 800 cây, `max_depth=None` có thể nặng hàng trăm MB. `git add .` sẽ đưa vào repo | Thêm `models/**/*.joblib`. Lưu mô hình đóng băng bằng GitHub Release hoặc Git LFS, chỉ commit `FROZEN.sha256` và metadata **[Đã sửa 27/10]** |
| R4 | `config.yaml`: `period.end: 2025`. `open_meteo` cắt `effective_end = min(31/12/end, hôm nay − 7 ngày)` | `make monthly` (F3) chạy mỗi tháng nhưng **không bao giờ tải thêm dữ liệu 2026**. `predict --month 2026-xx` sẽ báo thiếu dòng | Cho phép `end: auto` (năm hiện tại), hoặc job đọc năm từ ngày chạy **[Đã sửa một phần 27/10]** Code đã hỗ trợ `end: auto`; `config.yaml` cố ý giữ 2025 đến khi có `test_end` |
| R5 | `make data` tải lại toàn bộ ONI, DMI, lưu lượng | Mỗi lần chạy job tháng, `check-raw` báo `[ĐỔI]` 3 file. Dữ liệu ngoài có thể bị hiệu chỉnh hồi tố mà không ai biết | Lưu bản ngoài theo ngày tải (`oni_2026-11-10.txt`), manifest theo phiên bản, log độ lệch G3 trong mỗi lần chạy |
| R6 | `data/raw` có **104 file `*_soil_era5_*`** không nằm trong manifest; `hourly_vars: []` nên code không đọc chúng | Không gây sai số nhưng làm rối kiểm tra "94 file" và chiếm dung lượng | Chuyển sang `data/_archive/` hoặc xóa, ghi chú trong README |
| R7 | `website_ui` có cả `package-lock.json` và `pnpm-lock.yaml` (pnpm chưa commit). `web.Dockerfile` dùng `npm ci` | Hai lockfile dễ lệch phiên bản; build Docker và build local cho kết quả khác nhau | Chọn một trình quản lý gói. Nếu giữ npm thì xóa hai file pnpm |
| R8 | `web.Dockerfile` copy `dist` vào nginx mặc định, không có cấu hình fallback SPA | Nếu UI dùng route phía client, tải lại trang con sẽ trả 404 | Thêm `try_files $uri /index.html` hoặc xác nhận UI không dùng router |
| R9 | `src/lib/aggregate.js` vẫn dùng `mean` khi gộp SRI cho 6 tỉnh/thành | Đúng như roadmap đã nêu ở E3. Ghi lại để không quên | Giữ kế hoạch sửa ở E3 |
| R10 | Luật trong `mock.js` và `recommend.py` khớp về điều kiện và tiêu đề. Chỉ khác phần "why" của tôm (UI dùng `pWet`) | Kiểm tra R6 chỉ so tiêu đề nên vẫn đạt | Đưa luật ra một file YAML dùng chung cho cả UI và backend để tránh lệch về sau |

### PT2.3. Mâu thuẫn về lịch nghiệm thu

| Ngày | Roadmap yêu cầu | Điều kiện tiên quyết bị thiếu |
|--------|------------------------|------------------------|
| ≤ 08/11 | Đóng băng mô hình, chặn test bằng `test_end` | Cần sửa `period.end` **sau** khi đã chặn test, nếu không `assign_split` gán 2025-10 trở đi vào test |
| 10/11 | Crawl tới 2026-10, phát hành dự báo live 2026-10 | Cần snapshot dữ liệu cũ **trước** lần crawl này (M3). Cần DMI tháng 9/2026 cho `dmi_lag1`; HadISST thường công bố chậm khoảng 1 tháng, có thể chưa có |
| 08–10/12 | Crawl tới 2026-11, chạy `verify_forward` | Kết quả tháng 9–11/2026 dựa trên ERA5T sơ bộ. Roadmap đã nêu, nhưng nên ghi rõ trong kết luận |
| 06/12 | Hạn deploy (cổng tuần 8) | Nghiệm thu kéo dài tới 28/12, tức là báo cáo cuối viết **sau** hạn deploy. Cần xác nhận với giảng viên hạn nộp thật |

## PT3. Vấn đề phương pháp có thể làm sai lệch kết quả

### PT3.1. Phân bố lớp lệch giữa val và test

Val (2019–2021) chứa đợt hạn mặn lịch sử 2019–2020, nên tỉ lệ Hạn là 21,7%. Test (2022–2025) chứa giai đoạn La Niña ba năm liên tiếp, nên tỉ lệ Hạn chỉ 7,2%. Hệ quả:

- **Isotonic fit trên val** học rằng mô hình "thiếu tự tin" ở lớp Hạn và đẩy P(Hạn) lên. Trên test, P(Hạn) sẽ bị **thổi phồng**, Brier score xấu và precision lớp Hạn thấp.
- **τ chọn trên val** với ràng buộc recall ≥ 0,60 trên 93 mẫu Hạn. Trên test chỉ có 42 mẫu Hạn, gần như chỉ từ mùa khô 2024. CI của recall rộng khoảng ±0,15, nên đạt hay trượt E1b phụ thuộc vào một đợt hạn duy nhất.
- **Isotonic trên 429 dòng** (tương đương khoảng 33 tháng độc lập) dễ quá khớp, cho đường hiệu chỉnh dạng bậc thang.
- **Chọn mô hình trên val** theo BA với ngưỡng chênh 0,01 nằm trong nhiễu thống kê của 33 tháng.

### PT3.2. Nhãn h1 chồng lấn với thông tin đã biết

SPEI-3 của tháng t+1 tính từ cân bằng nước của các tháng t−1, t, t+1. Tại thời điểm dự báo, **2/3 cửa sổ đã quan trắc**. Ở h2 còn 1/3, h3 không còn phần nào.

| Horizon | Phần cửa sổ SPEI-3 đã biết tại t | Hệ quả |
|--------|------------------------|------------------------|
| h1 | 2/3 | Persistence rất mạnh; BA ≥ 0,60 gần như chắc đạt nhưng nói ít về năng lực dự báo |
| h2 | 1/3 | Đây là horizon "thật". Mục tiêu BA ≥ 0,60 khó nếu thiếu tín hiệu khí hậu quy mô lớn |
| h3 | 0 | Chỉ còn ENSO, IOD, lưu lượng và độ ẩm đất mang thông tin |

Vì vậy chỉ số chính nên là **skill so với persistence** (RPSS, skill RMSE), không phải BA tuyệt đối. Nên báo cáo thêm **SPEI-1 tháng t+h** làm mục tiêu phụ vì nó không chồng lấn.

### PT3.3. Bản chất "hạn" ở ĐBSCL mùa khô

Tháng 12–4 ở ĐBSCL gần như không mưa, nên cân bằng nước D = P − ET0 chủ yếu phản ánh **biến động ET0** (nhiệt độ, bức xạ). Thiệt hại thực tế mùa khô đến từ **hạn thủy văn** (lưu lượng thượng nguồn Mekong, vận hành đập, mực nước Biển Hồ) và **xâm nhập mặn**, không chỉ từ mưa tại chỗ. SPEI-3 tại 13 điểm là chỉ số khí tượng hợp lệ, nhưng cần nói rõ giới hạn này trong báo cáo, và nên bổ sung chỉ số thủy văn (CT1).

### PT3.4. Hai mô hình riêng cho cùng một đại lượng

- **Bộ phân loại** cho P(Hạn) và lớp `cls` để tô bản đồ. **Bộ hồi quy** cho `spei_pred`, q10, q90 để vẽ đồ thị. Hai mô hình học độc lập nên có thể xảy ra trường hợp `cls = Hạn` nhưng `spei_pred = −0,4`. UI sẽ hiển thị hai thông tin trái nhau.
- `predict.py` sắp xếp `[q10, reg, q90]` theo hàng để tránh phân vị cắt nhau. Nếu `reg` (có thể là RF hoặc Ridge) nằm ngoài khoảng q10–q90 của XGBoost, giá trị `spei_pred` bị **thay bằng một phân vị**. Trong `select.py`, độ phủ q10–q90 lại được tính **không sắp xếp**. Chỉ số báo cáo và đầu ra vận hành vì thế không cùng định nghĩa.
- Mô hình phân vị dùng lại tham số tốt nhất của XGBoost **bình phương sai số**, không được tinh chỉnh cho hàm mất mát phân vị. Không có bước hiệu chỉnh độ phủ (conformal), nên độ phủ 80% không được đảm bảo.
- API gọi `spei_pred` là `q50`, nhưng đó là **trung bình có điều kiện**, không phải trung vị.

### PT3.5. Mô hình vận hành cũ hơn dữ liệu 4–7 năm

Theo B3, mô hình phân loại chỉ học trên train (1997–2018). Mô hình hồi quy học trên train + val (đến 2021). Mô hình được đóng băng và dùng để phát hành dự báo năm 2026. Như vậy dự báo vận hành bỏ qua 2019–2025, gồm hai đợt hạn mặn 2019–2020 và 2023–2024. Cách làm phổ biến là: **đánh giá** trên phiên bản khóa, sau đó **fit lại cùng cấu hình** trên toàn bộ dữ liệu đến tháng mới nhất để vận hành. Muốn làm được, hiệu chỉnh và τ phải học từ OOF của CV chứ không từ val (CT4).

### PT3.6. Kích thước mẫu hiệu dụng nhỏ

13 trạm nằm trong bán kính khoảng 200 km, cùng chịu một hệ thời tiết. Ba tập thực chất có khoảng **258 / 33 / 45 "mẫu độc lập" theo tháng**. Bộ đặc trưng cây có 91 cột, gồm one-hot trạm. Nguy cơ quá khớp cao, nhất là với Random Forest `max_depth=None`. Roadmap đã đúng khi dùng block bootstrap theo tháng, nhưng cần thêm:

- Giảm đặc trưng bằng permutation importance trên CV.
- Thử bỏ one-hot trạm. Roadmap đã cảnh báo nếu `coastal` hoặc trạm đứng top 3 SHAP.
- So sánh với một baseline tuyến tính rất ít tham số (CT3).

### PT3.7. Chỉ số rủi ro mặn SRI

- **Ngưỡng tính trên SPEI quan trắc, vận hành dùng SPEI dự báo.** Dự báo hồi quy luôn co về 0, nên thành phần hạn trong SRI vận hành nhỏ hơn phân phối dùng để đặt ngưỡng p60/p85. Kết quả là mức "Cao" xuất hiện **ít hơn hệ thống**. Cần đặt ngưỡng trên SRI tính bằng SPEI dự báo OOF, hoặc quantile-mapping.
- **Mức theo phân vị là mức tương đối.** p85 nghĩa là theo định nghĩa 15% ô mùa khô trên train là "Cao", bất kể độ mặn thật bao nhiêu ‰. Không nên ghép trực tiếp với ngưỡng ‰ của cây trồng (M8).
- **Kiểm tra C4 bị tuần hoàn một phần.** Năm 2016 nằm trong train, vừa dùng tính ngưỡng vừa dùng kiểm tra. Năm 2020 thuộc val. Chỉ 2024 là độc lập, và roadmap đã đúng khi giữ nó ngoài quá trình chỉnh trọng số.
- **Trọng số 0,4 / 0,3 / 0,2 / 0,1 chọn tay.** Cần nêu nguồn tham khảo, hoặc học từ nhãn khi đủ.
- `part.sum(min_count=4)` cho NaN ở các tháng thiếu SPEI dự báo, kể cả tháng mùa mưa (vì NaN × 0 = NaN). Kiểm tra S1 "đủ mọi ô" có thể trượt dù không có lỗi logic.

### PT3.8. Mốc so sánh Climatology quá yếu

Climatology dạng "lớp phổ biến nhất theo (trạm, tháng)" gần như luôn ra "Bình thường", nên BA ≈ 0,33 theo định nghĩa. Vượt mốc này ở h3 (E1d) gần như chắc chắn và không chứng minh được gì. Cần climatology **xác suất** (tần suất lớp theo trạm, tháng) và chấm bằng RPSS hoặc Brier skill.

### PT3.9. RAG và hệ khuyến nghị

- **Bộ 40 câu hỏi do chính nhóm soạn sau khi đã đọc kho tài liệu.** Hit@5 sẽ lạc quan. Quy tắc chỉ chỉnh trên 20 câu đầu là tốt nhưng chưa đủ. Nên có người ngoài soạn một phần câu hỏi.
- **5 câu ngoài kho** quá ít để kết luận về khả năng từ chối. Ngưỡng "4/5" tương ứng tỉ lệ 80% với CI rất rộng.
- **Chia đoạn theo trang.** Một điều khoản nằm vắt qua hai trang bị cắt đôi. Văn bản hành chính Việt Nam có cấu trúc Chương, Điều, Khoản rõ ràng, nên chia theo cấu trúc sẽ tốt hơn.
- **Tài liệu cũ và tài liệu mới lẫn nhau.** Bộ NN&PTNT và Bộ TN&MT đã hợp nhất thành Bộ NN&MT năm 2025. Công văn cũ có thể đã hết hiệu lực. Truy hồi chưa xét năm ban hành.
- **Chi phí và độ trễ.** Mỗi trang khuyến nghị có thể có 5–8 hành động, mỗi hành động một lần gọi LLM. Cần sinh trước trong job tháng và lưu vào DB.
- **Prompt caching (R7).** Phần `system` cố định trong D4 chỉ vài trăm token. Dưới ngưỡng tối thiểu của model, cache sẽ không ghi và `cache_read_input_tokens` luôn bằng 0. Tiêu chí R7 "cache_read > 0 từ câu thứ 2" khả năng cao không đạt.
- **Tham số Claude API trong D4 đã đúng** với tài liệu hiện hành: document block có `citations`, phản hồi trả `cited_text` và `document_index`; `output_config.effort = "low"`; không gửi `temperature`/`top_p` (từ 21/10/2026 sẽ trả lỗi 400); `fallbacks="default"` đi cùng beta `server-side-fallback-2026-07-01`. Lưu ý effort mặc định của `claude-opus-5-5` là `medium`, nên đặt `low` tường minh như roadmap là hợp lý.

## PT4. Khó khăn dự kiến khi triển khai

| # | Khó khăn | Mức | Vì sao | Cách giảm thiểu |
|----|------------------------|--------|------------------------|------------------------|
| K1 | Thu thập 150 nhãn mặn bằng tay | Cao | Bản tin SIWRR, Sở NN&MT thường là PDF hoặc ảnh; trạm đo, đơn vị (‰, mg/l Cl-) và tần suất không đồng nhất | Đổi đơn vị nhãn sang **chiều dài xâm nhập 4‰** theo 7 cửa sông chính; dùng bộ dữ liệu đã công bố trong các bài báo; nhập liệu có kiểm tra chéo |
| K2 | 60 tài liệu RAG, phủ 13 tỉnh × 6 nhóm cây/con | Cao | Nhiều công văn là PDF scan, cần OCR tiếng Việt; trang web Sở thay đổi sau sáp nhập tỉnh 2025 | Ưu tiên tài liệu cấp vùng; OCR bằng Tesseract `vie`; lưu bản gốc kèm URL lưu trữ (Wayback) |
| K3 | Độ trễ dữ liệu vận hành | Trung bình | DMI HadISST chậm khoảng 1 tháng; ONI theo mùa 3 tháng; GloFAS gần thời gian thực khác bản tái phân tích | Thay `dmi_lag1` bằng `dmi_lag2`; dùng Niño 3.4 tháng (OISST) thay ONI; đánh dấu nguồn "reanalysis/near-real-time" |
| K4 | Tài nguyên VPS | Cao | bge-m3 và bge-reranker-v2-m3 mỗi mô hình khoảng 568 triệu tham số, cần khoảng 2,2 GB RAM mỗi mô hình ở FP32; pip trên Linux mặc định tải torch kèm CUDA (vài GB) | Cài torch bản CPU; dùng ONNX hoặc INT8; tính sẵn embedding tài liệu; cân nhắc bỏ reranker nếu Hit@5 vẫn đạt; VPS tối thiểu 8 GB RAM |
| K5 | An toàn endpoint `/chat` công khai | Cao | Không xác thực, CORS mặc định `*`, mỗi câu hỏi gọi LLM trả phí | Giới hạn tần suất theo IP, độ dài câu hỏi tối đa, CORS đúng tên miền, ngân sách chi tiêu theo tháng |
| K6 | CI | Trung bình | `pip install -r requirements.txt` kéo torch và sentence-transformers, chậm và nặng; test cần dữ liệu đã bị gitignore | Tách `requirements-ci.txt`; dùng fixture dữ liệu tổng hợp nhỏ; đánh dấu test cần dữ liệu thật bằng marker riêng |
| K7 | Thời gian huấn luyện | Thấp | 3 horizon × 3 mô hình × 2 bài toán × 40 vòng × 9 fold, khoảng 30–90 phút | Chạy thử `--n-iter 3` trước; dùng Optuna có dừng sớm; lưu cache kết quả CV |
| K8 | Tải công việc một người | Cao | Tuần 3 vừa tiền xử lý, baseline, vừa thu 20 tài liệu, 50 nhãn; tuần 7–8 vừa backend, frontend, deploy vừa viết báo cáo | Áp dụng MoSCoW (CT9); đặt tuần 8 là tuần đệm, không thêm tính năng mới |
| K9 | Kỷ luật "test chạy một lần" | Trung bình | Nếu h2 trượt, áp lực chạy lại `--force-test` nhiều lần rất lớn | Đánh giá chính bằng rolling-origin (CT7) để không phụ thuộc một lần chạy test duy nhất |

## PT5. Trạng thái xử lý ngày 27/10/2026

Các lỗi cơ bản (không thuộc logic mô hình) đã được sửa trên nhánh `week3-preprocess`, chưa commit. `make test` chạy 7/7 test.

| Mã | Vấn đề | Việc đã làm | File |
|------------------------|------------------------|------------------------|------------------------|
| R1, R2, R3 | `.gitignore` chặn `*.md`, `*.pdf`; sai chính tả `nodeedon_modules/`; không chặn `*.joblib` | Bỏ chặn `*.md` và `*.pdf` (chỉ còn chặn `reports/**/*.pdf`); sửa `node_modules/`; thêm `models/**/*.joblib`, `website_ui/dist/` | `.gitignore` |
| R4 | `period.end` cố định làm job tháng không tải được dữ liệu năm mới | Thêm `end_year()` và hỗ trợ `period.end: auto`; giữ `end: 2025` kèm chú thích "chỉ đổi sau khi có `test_end`"; thêm 2 test | `src/mekong/config.py`, `config.yaml`, `tests/test_features.py` |
| M1 | Tham chiếu "mục 11", "B7" sai | Trỏ về phương án dự phòng ở mục 12 (4 chỗ trong roadmap, 1 chỗ trong báo cáo tuần 3) | `docs/ROADMAP_WEEK3.md`, `docs/week3_report.md` |
| M2 | T2 ghi "dữ liệu chưa tồn tại" | Đổi tên thành "Holdout ngoài thời gian"; ghi rõ chỉ T3 là dự báo tiến thật | `docs/ROADMAP_WEEK3.md` mục 11.2 |
| M3, M4 | Snapshot và `freeze-raw` xếp sau lần crawl đầu tiên | Chuyển lên ngày 10/11, trước khi crawl dữ liệu 2026 | `docs/ROADMAP_WEEK3.md` mục 11.10 |
| Số test | Roadmap ghi 5 test và cổng tuần 3 là 13 test | Cập nhật thành 7 test và cổng tuần 3 là 15 test | `docs/ROADMAP_WEEK3.md` mục 1, 3, 5 |

**Còn mở, cần quyết định:** R6 (104 file `*_soil_*` không dùng), R7 (hai lockfile npm và pnpm), M5–M10 và toàn bộ PT3 (logic mô hình). Phương án cho các mục này nằm ở Phần III.

\newpage

# Phần II. Luồng thực hiện

## 3. Lịch 6 tuần và cổng kiểm tra

Mỗi tuần kết thúc bằng một **cổng kiểm tra** (gate). Không qua cổng thì không sang giai đoạn sau, mà xử lý theo phương án dự phòng ở mục 12.

| Tuần | Ngày | Việc chính | Việc song song | Cổng kiểm tra cuối tuần |
|------------|--------|------------------------|------------------------|------------------------|
| **3** | 26/10 – 01/11 | A2 kiểm lại dữ liệu → A4–A10 tiền xử lý → A11 baseline sạch | Thu 20 tài liệu RAG, 50 nhãn mặn | `make test` pass 15 test; `week3_baselines.csv` có 9 dòng; Logistic h1 BA ≥ Persistence h1 |
| **4** | 02/11 – 08/11 | B1 evaluate → B2 tinh chỉnh RF/XGB/linear → B3 chọn + hiệu chỉnh + τ → B4 test một lần → B5 SHAP → B6 dự báo vận hành | Thu thêm tới 40 tài liệu, 100 nhãn | `week4_test_results.json` có đủ 3 horizon kèm CI; h1 đạt E1 |
| **5** | 09/11 – 15/11 | C2 nhãn mặn → C3 SRI → C4 kiểm tra định tính → (C5 nếu đủ nhãn); D2 ingest | Đủ 60 tài liệu, 150 nhãn | `salinity_risk.csv` đủ dòng; ≥ 80% ô định tính đạt; index RAG dựng xong |
| **6** | 16/11 – 22/11 | D3 truy hồi → D4 sinh câu trả lời → D5 bộ luật → D6 đánh giá RAG | Soạn 40 câu hỏi kiểm thử | `week6_rag_eval.csv`: Hit@5 ≥ 0,8, trích dẫn ≥ 90% |
| **7** | 23/11 – 29/11 | E1 DB → E2 API → E3 nối UI với API, sửa 3 điểm UI | Viết báo cáo cuối | UI chạy với `VITE_API_URL`, không còn mock; 3 luồng hoạt động |
| **8** | 30/11 – 06/12 | F1 Docker → F2 CI → F3 VPS + HTTPS → F4 job hàng tháng → báo cáo | Chạy scorecard (10.6) | URL public; CI xanh; scorecard ≥ 80 |
| **Nghiệm thu** | 08/12 – 28/12 | Crawl dữ liệu đến 2026-11 → nghiệm thu tiến (mục 11) → báo cáo cuối | Dự báo live 2026-10, 2026-11 | `forward_verification.json`; bảng kết luận 11.9 |

## 4. Quy ước chung

- **Không sửa** các module đã chạy ổn (`config`, `ingestion`, `quality`, `features`). Chỉ **thêm** module mới vào `forecasting`, `salinity`, `rag`, `services`, `storage`, `api`.
- Mọi tham số đặt trong `config.yaml`. Mọi đường dẫn lấy qua `mekong.config.get_path`. Mọi script chạy được bằng `python -m mekong.<module>` và có target trong `Makefile`.
- **Tập test chỉ chạy một lần** (bước B4). Lần chạy được ghi khóa vào `reports/TEST_RUN.lock`. Mọi lựa chọn mô hình, tham số và ngưỡng chỉ dựa trên train (kiểm định chéo) và val.
- **Git:** mỗi tuần một nhánh (`week3-preprocess`, `week4-model`, …), commit sau mỗi bước qua được "Kiểm tra", merge vào `main` khi qua cổng tuần.
- **Khóa API** (`ANTHROPIC_API_KEY`) đặt trong `.env`, không commit.
- **Seed** cố định `random_state: 42` (đã có trong config) cho mọi mô hình và bootstrap.

**Thư viện cần thêm vào `requirements.txt`** (thêm dần theo giai đoạn):

```text
# Giai đoạn B
xgboost>=2.1
shap>=0.46
joblib>=1.4
# Giai đoạn D
pypdf>=5.0
sentence-transformers>=3.0
rank-bm25>=0.2.2
underthesea>=6.8
anthropic>=1.0
# Giai đoạn E
fastapi>=0.115
uvicorn[standard]>=0.30
psycopg[binary]>=3.2
pgvector>=0.3
httpx>=0.27          # cho TestClient của FastAPI
```

```bash
source .venv/bin/activate
make install                 # sau khi thêm dòng vào requirements.txt
python -c "import xgboost, shap; print(xgboost.__version__, shap.__version__)"
```

## 5. Giai đoạn A: Dữ liệu model-ready (Week 3)

### A2. Kiểm lại đầu vào (không cần code mới)

- **Mục tiêu:** chắc chắn dữ liệu đầu vào của giai đoạn A giống hệt Week 2.
- **Lệnh chạy:**

```bash
cd /Users/maiphutan/mekong_drought_forecast_RAG
make check-raw       # 94 file, 0 đổi, 0 mất -> thoát mã 0
make validate        # 0 ERROR
make build           # full (5460, 94), ml (4446, 94)
make test            # 7 test pass
```

- **Kiểm tra:** chạy đoạn kiểm nghiệm dataset ở **mục 10.1**. Mọi dòng phải in `OK`.

### A4–A10. Nhãn, chọn đặc trưng, pipeline, chia tập, fold, xuất dữ liệu

- **Mục tiêu:** tạo `model_input_h{1,2,3}.csv` và `feature_list_h{1,2,3}.json`. Đây là đầu vào **duy nhất** của giai đoạn B.
- **Phương pháp** (tóm tắt, chi tiết ở `ROADMAP_6_TUAN.md` mục A4–A10):
  - Nhãn 3 lớp theo SPEI-3 tháng t+h: Hạn ≤ −1 < Bình thường < 1 ≤ Ẩm.
  - Loại cột rò rỉ `oni`, `dmi` (chỉ dùng `oni_lag2/3`, `dmi_lag1`); còn **77 đặc trưng thô**.
  - Biến đổi fit trên train: cờ ngày nóng, log, dị thường theo (trạm, tháng) cho ẩm đất, one-hot trạm. Bộ "tree" có **91 cột**, bộ "linear" có **73 cột** (bỏ một vế của các cặp tương quan > 0,9 và chuẩn hóa).
  - Chia tập theo cột `split` có sẵn. Kiểm định chéo 9 fold mở rộng theo năm 2010–2018, khoảng đệm 3 tháng.
- **Code:** chép nguyên văn từ `ROADMAP_6_TUAN.md`:

| File mới | Lấy từ |
|------------------------|------------------------|
| `src/mekong/forecasting/transformers.py` | mục A6 |
| `src/mekong/forecasting/preprocess.py` | mục A10 (toàn văn, gồm hàm của A4–A9) |
| `tests/test_preprocess.py` | mục A10 |
| `Makefile` → target `preprocess` | mục A10 |

- **Lệnh chạy:**

```bash
make check-raw && make preprocess && make test
ls data/processed/model_input_h*.csv models/feature_list_h*.json
```

- **Kiểm tra:**
  - Log in bảng số mẫu theo lớp, khớp: h1 train 579 / 2005 / 770, val 93 / 308 / 28, test 42 / 375 / 168.
  - Log in "tree 91 cột, linear 73 cột".
  - `make test`: 15 test pass (7 cũ + 8 mới).

### A11. Baseline với dữ liệu sạch

- **Mục tiêu:** có mốc so sánh **không rò rỉ** và biết sớm h2 có khả năng đạt 0,60 hay không.
- **Code:** `src/mekong/forecasting/evaluate.py` (phần lõi), `src/mekong/forecasting/baseline.py`, target `baseline`. Cả ba lấy từ `ROADMAP_6_TUAN.md` mục A11. File `evaluate.py` sẽ được mở rộng ở B1.
- **Lệnh chạy:**

```bash
make baseline
column -s, -t < reports/week3_baselines.csv
```

- **Kiểm tra / cách đọc kết quả:**

| Quan sát | Kết luận |
|------------------------|------------------------|
| Climatology BA ≈ 0,33–0,40 | Đúng kỳ vọng (mốc thấp nhất) |
| Linear h1 BA ≥ Persistence h1 | Pipeline đúng, qua cổng Week 3 |
| Linear h2 BA ≥ 0,55 | h2 có khả năng đạt 0,60 sau khi tinh chỉnh cây |
| Linear h2 BA < 0,50 | Kích hoạt sớm phương án dự phòng "h2 không đạt BA 0,60" (mục 12) |

- **Ghi kết quả:** so với bảng thử nghiệm khả thi (mục 2.2 của `ROADMAP_6_TUAN.md`). Phần chênh lệch chính là **mức ảnh hưởng của rò rỉ ONI/DMI**. Ghi vào `docs/week3_report.md`.

**Cổng Week 3:** `make test` pass; có 3 `model_input_h*.csv`, 3 `feature_list_h*.json`, `week3_baselines.csv` (9 dòng).

## 6. Giai đoạn B: Mô hình dự báo hạn (Week 3–4)

### 6.1. Danh sách thuật toán (cố định, tiêu chí E5)

| # | Thuật toán | Hồi quy (SPEI-3, vẽ đồ thị) | Phân loại 3 lớp (KPI, bản đồ) | Pipeline |
|----|------------------------|------------------------|------------------------|------------------------|
| 1 | Climatology | TB theo (trạm, tháng) | lớp phổ biến nhất theo (trạm, tháng) | không |
| 2 | Persistence | SPEI-3(t+h) = SPEI-3(t) | lớp của SPEI-3(t) | không |
| 3 | Tuyến tính | Ridge | Logistic Regression, `class_weight="balanced"` | linear |
| 4 | Random Forest | RandomForestRegressor | RandomForestClassifier, `balanced_subsample` | tree |
| 5 | XGBoost | XGBRegressor + 2 mô hình phân vị q0,1 / q0,9 | XGBClassifier, `sample_weight` cân bằng lớp | tree |

Chiến lược **direct**: mỗi horizon một mô hình riêng. Không dùng SMOTE, vì mẫu tổng hợp phá cấu trúc thời gian giữa các cột trễ.

### B1. Mở rộng module đánh giá

- **Mục tiêu:** một nơi duy nhất tính mọi chỉ số, kèm khoảng tin cậy và chỉ số theo nhóm.
- **Phương pháp:**
  - **Block bootstrap theo tháng:** lấy mẫu có hoàn lại các *tháng*, giữ nguyên 13 trạm của tháng đó. Lý do: 13 trạm cùng tháng tương quan mạnh, nên bootstrap theo dòng sẽ cho CI hẹp giả tạo.
  - **Skill so với persistence:** `1 − RMSE_model / RMSE_persistence`. Lớn hơn 0 nghĩa là mô hình có ích.
  - **Theo nhóm:** theo trạm, vùng (ven biển / nội đồng), mùa (khô 12–5 / mưa 6–11).
- **Code:** thay `src/mekong/forecasting/evaluate.py` bằng bản đầy đủ:

```python
"""Chỉ số đánh giá dùng chung cho mọi mô hình dự báo hạn."""
import numpy as np
import pandas as pd
from sklearn.metrics import (accuracy_score, balanced_accuracy_score, confusion_matrix, f1_score,
                             mean_absolute_error, mean_squared_error, precision_score, r2_score,
                             recall_score)

DROUGHT = 0                 # mã lớp Hạn trong y_cls
LABELS = [0, 1, 2]          # Hạn, Bình thường, Ẩm
DRY_SEASON = [12, 1, 2, 3, 4, 5]


def drought_recall(y_true, y_pred):
    return recall_score(np.asarray(y_true) == DROUGHT, np.asarray(y_pred) == DROUGHT,
                        zero_division=np.nan)


def classification_metrics(y_true, y_pred):
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    d_true, d_pred = y_true == DROUGHT, y_pred == DROUGHT
    return {
        "accuracy": accuracy_score(y_true, y_pred),
        "balanced_accuracy": balanced_accuracy_score(y_true, y_pred),
        "macro_f1": f1_score(y_true, y_pred, average="macro", zero_division=0),
        "drought_recall": recall_score(d_true, d_pred, zero_division=0),
        "drought_precision": precision_score(d_true, d_pred, zero_division=0),
        "drought_f1": f1_score(d_true, d_pred, zero_division=0),
        "recall_per_class": recall_score(y_true, y_pred, labels=LABELS, average=None,
                                         zero_division=0).tolist(),
        "confusion": confusion_matrix(y_true, y_pred, labels=LABELS).tolist(),
    }


def regression_metrics(y_true, y_pred, y_persist=None):
    out = {
        "rmse": float(np.sqrt(mean_squared_error(y_true, y_pred))),
        "mae": float(mean_absolute_error(y_true, y_pred)),
        "r2": float(r2_score(y_true, y_pred)),
    }
    if y_persist is not None:
        rmse_p = float(np.sqrt(mean_squared_error(y_true, y_persist)))
        out["skill_vs_persistence"] = 1 - out["rmse"] / rmse_p
    return out


def bootstrap_ci(y_true, y_pred, dates, metric, n=1000, seed=42, alpha=0.05):
    """Khoảng tin cậy 95% bằng block bootstrap theo THÁNG (giữ nguyên 13 trạm của mỗi tháng).

    Trả về (giá trị trên toàn tập, cận dưới, cận trên)."""
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    months = pd.to_datetime(pd.Series(dates)).dt.to_period("M").to_numpy()
    groups = [np.flatnonzero(months == m) for m in np.unique(months)]
    rng = np.random.default_rng(seed)
    stats = []
    for _ in range(n):
        pick = rng.integers(0, len(groups), len(groups))
        idx = np.concatenate([groups[i] for i in pick])
        stats.append(metric(y_true[idx], y_pred[idx]))
    lo, hi = np.nanpercentile(stats, [100 * alpha / 2, 100 * (1 - alpha / 2)])
    return float(metric(y_true, y_pred)), float(lo), float(hi)


def by_group(df, y_true_col, y_pred_col, metric):
    """Chỉ số theo trạm, vùng và mùa. df cần cột date, station, coastal."""
    d = df.assign(season=np.where(pd.to_datetime(df["date"]).dt.month.isin(DRY_SEASON), "khô", "mưa"))
    rows = []
    for g in ("station", "coastal", "season"):
        for key, part in d.groupby(g):
            rows.append({"group": g, "value": key, "n": len(part),
                         "score": metric(part[y_true_col], part[y_pred_col])})
    return pd.DataFrame(rows)
```

- **Kiểm tra** (thêm vào `tests/test_evaluate.py`):

```python
import numpy as np
import pandas as pd

from mekong.forecasting.evaluate import bootstrap_ci, classification_metrics, regression_metrics


def test_perfect_prediction():
    y = np.array([0, 1, 2, 1, 0])
    m = classification_metrics(y, y)
    assert m["balanced_accuracy"] == 1 and m["drought_recall"] == 1


def test_skill_zero_when_equal_persistence():
    y, p = np.array([0.1, -1.2, 0.5]), np.array([0.0, -1.0, 0.3])
    assert abs(regression_metrics(y, p, y_persist=p)["skill_vs_persistence"]) < 1e-12


def test_bootstrap_ci_contains_point():
    rng = np.random.default_rng(0)
    dates = np.repeat(pd.date_range("2022-01-01", periods=40, freq="MS"), 13)
    y = rng.integers(0, 3, len(dates))
    p = np.where(rng.random(len(dates)) < 0.7, y, rng.integers(0, 3, len(dates)))
    point, lo, hi = bootstrap_ci(y, p, dates, lambda a, b: (a == b).mean(), n=300)
    assert lo <= point <= hi
```

### B2. Tinh chỉnh tham số (chỉ dùng train)

- **Mục tiêu:** tìm tham số tốt nhất cho từng (mô hình × horizon × bài toán) mà **không chạm** val/test.
- **Phương pháp:** `RandomizedSearchCV(n_iter=40)` trên 9 fold thời gian của A9. Phân loại dùng `scoring="balanced_accuracy"`, hồi quy dùng `neg_root_mean_squared_error`. XGBoost phân loại nhận `sample_weight` cân bằng lớp qua tham số `model__sample_weight`.
- **Code:** file mới `src/mekong/forecasting/train.py`:

```python
"""Tinh chỉnh RF / XGBoost / tuyến tính bằng kiểm định chéo theo thời gian (chỉ dùng train).

Chạy:  python -m mekong.forecasting.train --horizon 1 --model xgb [--task cls|reg|both] [--n-iter 40]
Đầu ra:
  models/search/{task}_{model}_h{h}.joblib   estimator tốt nhất (fit trên train) + tham số + điểm CV
  reports/week4_cv_results.csv               nối thêm 1 dòng cho mỗi lần chạy
"""
import argparse
import logging
from datetime import datetime

import joblib
import pandas as pd
from scipy.stats import loguniform, randint, uniform
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.model_selection import RandomizedSearchCV
from sklearn.pipeline import Pipeline
from sklearn.utils.class_weight import compute_sample_weight
from xgboost import XGBClassifier, XGBRegressor

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.preprocess import (build_preprocessor, load_model_input, select_features,
                                           split_frames, time_series_folds)

log = logging.getLogger("forecasting.train")

RF_SPACE = {"model__n_estimators": randint(300, 801),
            "model__max_depth": [None, 6, 10, 14, 20],
            "model__min_samples_leaf": randint(3, 21),
            "model__max_features": ["sqrt", 0.3, 0.5]}
XGB_SPACE = {"model__n_estimators": randint(200, 801),
             "model__max_depth": randint(3, 7),
             "model__learning_rate": uniform(0.02, 0.08),
             "model__subsample": uniform(0.7, 0.3),
             "model__colsample_bytree": uniform(0.5, 0.5),
             "model__min_child_weight": randint(1, 11),
             "model__reg_lambda": uniform(1, 9)}


def make_search_space(model, task, seed):
    """(kind của preprocessor, estimator, không gian tham số)."""
    if model == "linear":
        if task == "cls":
            return "linear", LogisticRegression(class_weight="balanced", max_iter=3000,
                                                random_state=seed), {"model__C": loguniform(1e-3, 10)}
        return "linear", Ridge(), {"model__alpha": loguniform(1e-2, 100)}
    if model == "rf":
        if task == "cls":
            return "tree", RandomForestClassifier(class_weight="balanced_subsample", n_jobs=1,
                                                  random_state=seed), RF_SPACE
        return "tree", RandomForestRegressor(n_jobs=1, random_state=seed), RF_SPACE
    if model == "xgb":
        if task == "cls":
            return "tree", XGBClassifier(objective="multi:softprob", eval_metric="mlogloss",
                                         tree_method="hist", n_jobs=1, random_state=seed), XGB_SPACE
        return "tree", XGBRegressor(objective="reg:squarederror", tree_method="hist", n_jobs=1,
                                    random_state=seed), XGB_SPACE
    raise ValueError(model)


def run(cfg, h, model, task, n_iter):
    fc = cfg["forecasting"]
    seed = fc["random_state"]
    train = split_frames(load_model_input(cfg, h))["train"]
    folds = time_series_folds(train, fc["cv_test_years"], fc["cv_gap_months"])
    kind, est, space = make_search_space(model, task, seed)
    pipe = Pipeline([("prep", build_preprocessor(kind, fc)), ("model", est)])
    y = train["y_cls"] if task == "cls" else train["y_reg"]
    search = RandomizedSearchCV(
        pipe, space, n_iter=n_iter if space else 1, cv=folds, n_jobs=-1, random_state=seed,
        scoring="balanced_accuracy" if task == "cls" else "neg_root_mean_squared_error",
        refit=True)
    fit_params = {}
    if model == "xgb" and task == "cls":
        fit_params["model__sample_weight"] = compute_sample_weight("balanced", y)
    search.fit(select_features(train, fc), y, **fit_params)

    i = search.best_index_
    result = {"horizon": h, "model": model, "task": task, "n_iter": n_iter,
              "cv_mean": search.cv_results_["mean_test_score"][i],
              "cv_std": search.cv_results_["std_test_score"][i],
              "best_params": {k.removeprefix("model__"): v for k, v in search.best_params_.items()},
              "trained": datetime.now().isoformat(timespec="seconds")}
    out_dir = get_path(cfg, "models", mkdir=True) / "search"
    out_dir.mkdir(exist_ok=True)
    joblib.dump({"estimator": search.best_estimator_, "kind": kind, **result},
                out_dir / f"{task}_{model}_h{h}.joblib")
    log.info("h%d %s %s: CV %.3f ± %.3f %s", h, model, task, result["cv_mean"], result["cv_std"],
             result["best_params"])
    return result


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--horizon", type=int, nargs="*", default=None)
    ap.add_argument("--model", choices=["linear", "rf", "xgb"], nargs="*",
                    default=["linear", "rf", "xgb"])
    ap.add_argument("--task", choices=["cls", "reg", "both"], default="both")
    ap.add_argument("--n-iter", type=int, default=40)
    args = ap.parse_args(argv)

    cfg = load_config(args.config)
    setup_logging("train", cfg)
    tasks = ["cls", "reg"] if args.task == "both" else [args.task]
    rows = [run(cfg, h, m, t, args.n_iter)
            for h in (args.horizon or cfg["forecasting"]["horizons"])
            for m in args.model for t in tasks]
    path = get_path(cfg, "reports", mkdir=True) / "week4_cv_results.csv"
    res = pd.DataFrame(rows).assign(best_params=lambda d: d["best_params"].astype(str))
    res.to_csv(path, mode="a", header=not path.exists(), index=False)
    print(res[["horizon", "model", "task", "cv_mean", "cv_std"]].round(3).to_string(index=False))


if __name__ == "__main__":
    main()
```

- **Makefile:**

```makefile
train:      ## tinh chỉnh linear/RF/XGB cho h1-h3 (chỉ train, CV thời gian)
	$(RUN) mekong.forecasting.train
```

- **Lệnh chạy:**

```bash
# chạy thử nhanh để bắt lỗi trước (khoảng 1–2 phút)
PYTHONPATH=src .venv/bin/python -m mekong.forecasting.train --horizon 1 --model xgb --task cls --n-iter 3
# chạy đầy đủ: 3 horizon × 3 mô hình × 2 bài toán (có thể mất 30–90 phút)
make train
ls models/search/
```

- **Kiểm tra:**
  - `models/search/` có 18 file (`{cls,reg}_{linear,rf,xgb}_h{1,2,3}.joblib`).
  - `week4_cv_results.csv`: điểm CV của cây ≥ linear ở h1. `cv_std` > 0,1 nghĩa là mô hình không ổn định giữa các năm; ghi lại năm nào kém (thường là năm ENSO mạnh).

### B3–B4. Chọn mô hình, hiệu chỉnh xác suất, ngưỡng τ, đánh giá test một lần

- **Mục tiêu:** chốt **một mô hình phân loại** và **một mô hình hồi quy** cho mỗi horizon, rồi đánh giá trung thực trên test.
- **Phương pháp:**
  1. **Chọn trên val:** phân loại theo BA val cao nhất; nếu chênh < 0,01 thì chọn mô hình có `cv_std` nhỏ hơn. Hồi quy theo RMSE val thấp nhất.
  2. **Hiệu chỉnh xác suất:** `CalibratedClassifierCV(FrozenEstimator(best), method="isotonic")` fit trên **val**. Mục đích: P(Hạn) trên bản đồ có ý nghĩa xác suất thật.
  3. **Ngưỡng τ lớp Hạn:** quy tắc dự báo "Hạn" nếu P(Hạn) ≥ τ, ngược lại chọn lớp lớn hơn giữa Bình thường và Ẩm. Quét τ ∈ [0,15; 0,50], chọn τ cho BA val cao nhất **trong số các τ có recall Hạn ≥ 0,60**.
  4. **Thay đổi so với roadmap cũ:** mô hình phân loại **không fit lại trên train + val**, vì bộ hiệu chỉnh và τ được học trên val. Fit lại sẽ làm chúng không còn khớp. Mô hình hồi quy và phân vị (không cần hiệu chỉnh) **được** fit lại trên train + val.
  5. **Test một lần:** chạy khi `reports/TEST_RUN.lock` chưa tồn tại; chạy xong thì ghi lock. Báo cáo mọi chỉ số kèm CI bootstrap 95%, so với Persistence và Climatology.
- **Code:** file mới `src/mekong/forecasting/select.py`:

```python
"""Chọn mô hình theo val, hiệu chỉnh xác suất, chọn ngưỡng τ, đánh giá test MỘT lần, lưu mô hình.

Chạy:  python -m mekong.forecasting.select [--force-test]
Đầu ra:
  models/drought_cls_h{h}.joblib, drought_reg_h{h}.joblib, drought_q10_h{h}.joblib, drought_q90_h{h}.joblib
  models/metadata_h{h}.json
  reports/week4_val_selection.csv, reports/week4_test_results.json, reports/TEST_RUN.lock
"""
import argparse
import json
import logging
import sys
from datetime import datetime

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.calibration import CalibratedClassifierCV
from sklearn.frozen import FrozenEstimator
from sklearn.metrics import balanced_accuracy_score, brier_score_loss
from sklearn.pipeline import Pipeline
from xgboost import XGBRegressor

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.baseline import climatology, persistence
from mekong.forecasting.evaluate import (bootstrap_ci, by_group, classification_metrics,
                                         drought_recall, regression_metrics)
from mekong.forecasting.preprocess import (build_preprocessor, load_model_input, select_features,
                                           split_frames)
from mekong.quality.freeze import file_sha256

log = logging.getLogger("forecasting.select")
MODELS = ["linear", "rf", "xgb"]


def decide(proba, tau):
    """Hạn nếu P(Hạn) >= τ; ngược lại lớp có xác suất lớn hơn giữa Bình thường (1) và Ẩm (2)."""
    other = np.where(proba[:, 2] > proba[:, 1], 2, 1)
    return np.where(proba[:, 0] >= tau, 0, other)


def choose_tau(y, proba, min_recall=0.6):
    best_key, best_tau = None, 0.5
    for tau in np.round(np.arange(0.15, 0.501, 0.01), 2):
        m = classification_metrics(y, decide(proba, tau))
        key = (m["drought_recall"] >= min_recall, m["balanced_accuracy"])
        if best_key is None or key > best_key:
            best_key, best_tau = key, float(tau)
    return best_tau


def load_search(cfg, task, model, h):
    return joblib.load(get_path(cfg, "models") / "search" / f"{task}_{model}_h{h}.joblib")


def pick_classifier(cfg, h, X_val, y_val):
    rows = []
    for m in MODELS:
        s = load_search(cfg, "cls", m, h)
        ba = balanced_accuracy_score(y_val, s["estimator"].predict(X_val))
        rows.append({"horizon": h, "task": "cls", "model": m, "val_score": ba, "cv_std": s["cv_std"]})
    df = pd.DataFrame(rows).sort_values("val_score", ascending=False)
    top = df[df["val_score"] >= df["val_score"].iloc[0] - 0.01].sort_values("cv_std")
    return top["model"].iloc[0], df


def pick_regressor(cfg, h, X_val, y_val):
    rows = []
    for m in MODELS:
        s = load_search(cfg, "reg", m, h)
        rmse = regression_metrics(y_val, s["estimator"].predict(X_val))["rmse"]
        rows.append({"horizon": h, "task": "reg", "model": m, "val_score": rmse, "cv_std": s["cv_std"]})
    df = pd.DataFrame(rows).sort_values("val_score")
    return df["model"].iloc[0], df


def quantile_model(cfg, h, alpha):
    params = load_search(cfg, "reg", "xgb", h)["best_params"]
    fc = cfg["forecasting"]
    return Pipeline([("prep", build_preprocessor("tree", fc)),
                     ("model", XGBRegressor(objective="reg:quantileerror", quantile_alpha=alpha,
                                            tree_method="hist", random_state=fc["random_state"],
                                            **params))])


def ci_block(y, pred, dates):
    return {name: bootstrap_ci(y, pred, dates, fn)
            for name, fn in (("balanced_accuracy", balanced_accuracy_score),
                             ("drought_recall", drought_recall))}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--force-test", action="store_true", help="chạy lại test dù đã có lock (phải ghi lý do)")
    args = ap.parse_args(argv)

    cfg = load_config(args.config)
    setup_logging("select", cfg)
    fc, scale = cfg["forecasting"], cfg["features"]["target_scale"]
    lock = get_path(cfg, "reports", mkdir=True) / "TEST_RUN.lock"
    if lock.exists() and not args.force_test:
        log.error("Đã đánh giá test lúc %s. Không chạy lại (dùng --force-test và ghi lý do vào báo cáo).",
                  lock.read_text().strip())
        sys.exit(1)

    models_dir = get_path(cfg, "models", mkdir=True)
    selection, results = [], {}
    for h in fc["horizons"]:
        data = load_model_input(cfg, h)
        parts = split_frames(data)
        train, val, test = parts["train"], parts["val"], parts["test"]
        X_val, X_test = select_features(val, fc), select_features(test, fc)

        # 1. chọn mô hình trên val
        cls_name, cls_tab = pick_classifier(cfg, h, X_val, val["y_cls"])
        reg_name, reg_tab = pick_regressor(cfg, h, X_val, val["y_reg"])
        selection += [cls_tab, reg_tab]

        # 2. hiệu chỉnh isotonic trên val, 3. chọn τ trên val
        base = load_search(cfg, "cls", cls_name, h)["estimator"]
        cal = CalibratedClassifierCV(FrozenEstimator(base), method="isotonic").fit(X_val, val["y_cls"])
        p_val = cal.predict_proba(X_val)
        tau = choose_tau(val["y_cls"].to_numpy(), p_val)

        # hồi quy + phân vị: fit lại trên train + val
        trval = pd.concat([train, val], ignore_index=True)
        X_trval = select_features(trval, fc)
        reg = clone(load_search(cfg, "reg", reg_name, h)["estimator"]).fit(X_trval, trval["y_reg"])
        q10 = quantile_model(cfg, h, 0.1).fit(X_trval, trval["y_reg"])
        q90 = quantile_model(cfg, h, 0.9).fit(X_trval, trval["y_reg"])

        # 5. đánh giá test MỘT lần
        p_test = cal.predict_proba(X_test)
        pred = decide(p_test, tau)
        clim_reg, clim_cls = climatology(train, test)
        pers_reg, pers_cls = persistence(test, fc["class_thresholds"], scale)
        reg_pred = reg.predict(X_test)
        lo, hi = q10.predict(X_test), q90.predict(X_test)
        y = test["y_cls"].to_numpy()
        results[f"h{h}"] = {
            "classifier": cls_name, "regressor": reg_name, "tau": tau,
            "model": classification_metrics(y, pred),
            "model_ci95": ci_block(y, pred, test["date"]),
            "persistence": classification_metrics(y, pers_cls),
            "climatology": classification_metrics(y, clim_cls),
            "regression": regression_metrics(test["y_reg"], reg_pred, y_persist=pers_reg),
            "interval_coverage_q10_q90": float(np.mean((test["y_reg"] >= lo) & (test["y_reg"] <= hi))),
            "brier_drought": float(brier_score_loss(y == 0, p_test[:, 0])),
            "by_group_ba": by_group(test.assign(pred=pred), "y_cls", "pred",
                                    balanced_accuracy_score).to_dict("records"),
            "n_test": int(len(test)), "n_drought_test": int((y == 0).sum()),
        }

        # 6. lưu mô hình + metadata
        for name, obj in (("cls", cal), ("reg", reg), ("q10", q10), ("q90", q90)):
            joblib.dump(obj, models_dir / f"drought_{name}_h{h}.joblib")
        src = get_path(cfg, "processed") / f"model_input_h{h}.csv"
        meta = {"horizon": h, "classifier": cls_name, "regressor": reg_name, "tau": tau,
                "calibration": "isotonic (fit trên val)", "class_names": fc["class_names"],
                "classifier_params": load_search(cfg, "cls", cls_name, h)["best_params"],
                "regressor_params": load_search(cfg, "reg", reg_name, h)["best_params"],
                "val_ba": float(cls_tab["val_score"].max()), "test": results[f"h{h}"]["model"],
                "source": src.name, "source_sha256": file_sha256(src),
                "trained": datetime.now().isoformat(timespec="seconds"),
                "model_version": f"h{h}-{cls_name}-{datetime.now():%Y%m%d}"}
        (models_dir / f"metadata_h{h}.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2, default=float), encoding="utf-8")
        log.info("h%d: cls=%s τ=%.2f reg=%s | test BA %.3f, recall Hạn %.3f",
                 h, cls_name, tau, reg_name, results[f"h{h}"]["model"]["balanced_accuracy"],
                 results[f"h{h}"]["model"]["drought_recall"])

    rep = get_path(cfg, "reports")
    pd.concat(selection).round(4).to_csv(rep / "week4_val_selection.csv", index=False)
    (rep / "week4_test_results.json").write_text(
        json.dumps(results, ensure_ascii=False, indent=2, default=float), encoding="utf-8")
    lock.write_text(datetime.now().isoformat(timespec="seconds"))
    log.info("đã ghi %s và khóa test", rep / "week4_test_results.json")


if __name__ == "__main__":
    main()
```

- **Makefile:**

```makefile
select:     ## chọn mô hình (val), hiệu chỉnh, τ, đánh giá test MỘT lần
	$(RUN) mekong.forecasting.select
```

- **Lệnh chạy:**

```bash
make select
python -m json.tool reports/week4_test_results.json | less
cat reports/TEST_RUN.lock
```

- **Kiểm tra:** đối chiếu với tiêu chí E1 bằng đoạn mã ở **mục 10.2**. Nếu h2 chưa đạt thì **không** chỉnh tham số dựa trên test. Quay lại B2 với các bước dự phòng ở mục 12 (chỉ dùng train/val), rồi chạy lại `select --force-test` **một lần duy nhất**, ghi rõ lý do và cả hai kết quả vào báo cáo.

### B5. Giải thích mô hình (SHAP)

- **Mục tiêu:** dữ liệu cho đồ thị 3 (SHAP của tỉnh đang chọn) và biểu đồ tổng thể cho báo cáo.
- **Phương pháp:** SHAP tính trên **mô hình hồi quy**, vì UI hiển thị "đóng góp vào SPEI-3 dự báo". SHAP của bộ phân loại là log-odds theo từng lớp, không khớp chú thích. Mô hình cây dùng `TreeExplainer`, Ridge dùng `LinearExplainer`.
- **Code:** file mới `src/mekong/forecasting/explain.py`:

```python
"""SHAP cho mô hình hồi quy SPEI-3.

Chạy:  python -m mekong.forecasting.explain       # biểu đồ tổng thể trên val + test
Dùng trong API:  explain_rows(cfg, h, X) -> (base, DataFrame shap theo cột sau biến đổi)
"""
import argparse

import joblib
import matplotlib
import pandas as pd
import shap

from mekong.config import get_path, load_config
from mekong.forecasting.preprocess import load_model_input, select_features, split_frames

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def explain_rows(cfg, h, X):
    pipe = joblib.load(get_path(cfg, "models") / f"drought_reg_h{h}.joblib")
    Xt = pipe.named_steps["prep"].transform(X)
    model = pipe.named_steps["model"]
    if hasattr(model, "feature_importances_"):
        explainer = shap.TreeExplainer(model)
    else:
        explainer = shap.LinearExplainer(model, Xt)
    values = explainer.shap_values(Xt)
    return float(explainer.expected_value), pd.DataFrame(values, columns=Xt.columns, index=X.index), Xt


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    fc = cfg["forecasting"]
    fig_dir = get_path(cfg, "figures", mkdir=True)
    for h in fc["horizons"]:
        parts = split_frames(load_model_input(cfg, h))
        df = pd.concat([parts["val"], parts["test"]], ignore_index=True)
        _, sv, Xt = explain_rows(cfg, h, select_features(df, fc))
        shap.summary_plot(sv.to_numpy(), Xt, max_display=15, show=False)
        plt.tight_layout()
        plt.savefig(fig_dir / f"shap_summary_h{h}.png", dpi=150)
        plt.close()
        sv.abs().mean().sort_values(ascending=False).head(15).to_csv(
            get_path(cfg, "reports") / f"shap_top15_h{h}.csv", header=["mean_abs_shap"])


if __name__ == "__main__":
    main()
```

- **Lệnh chạy:** `PYTHONPATH=src .venv/bin/python -m mekong.forecasting.explain`
- **Kiểm tra (hợp lý vật lý):** trong top 5 của h1 phải có `spei3` hoặc `spei3_lag*`. Ở h3, vai trò của `oni_lag2` / `q_TC_anom` phải tăng lên. Nếu `coastal` hoặc one-hot trạm đứng top 3, mô hình đang học "trạm nào hay hạn" thay vì học khí hậu. Khi đó cần ghi vào báo cáo.

### B6. Dự báo vận hành

- **Mục tiêu:** từ dữ liệu tháng t, sinh dự báo h1–h3 cho 13 trạm theo đúng schema mà API/UI cần.
- **Code:** file mới `src/mekong/forecasting/predict.py`:

```python
"""Dự báo vận hành cho tháng phát hành t.

Chạy:  python -m mekong.forecasting.predict --month 2025-12
Đầu ra: data/processed/forecast_<YYYY-MM>.csv
  run_month, station, horizon, target_month, spei_pred, q10, q90, p_drought, p_normal, p_wet, cls, tau, model_version
"""
import argparse
import json
import logging
import sys

import joblib
import numpy as np
import pandas as pd

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.preprocess import select_features
from mekong.forecasting.select import decide

log = logging.getLogger("forecasting.predict")


def forecast_month(cfg, month):
    fc = cfg["forecasting"]
    full = pd.read_csv(get_path(cfg, "processed") / "dataset_monthly_full.csv", parse_dates=["date"])
    rows_t = full[full["date"] == pd.Timestamp(f"{month}-01")].reset_index(drop=True)
    if len(rows_t) != len(cfg["stations"]):
        raise ValueError(f"{month}: có {len(rows_t)}/{len(cfg['stations'])} trạm")
    X = select_features(rows_t, fc)
    missing = X.columns[X.isna().any()].tolist()
    if missing:
        raise ValueError(f"{month}: thiếu đặc trưng {missing} -> cập nhật dữ liệu (make data) trước")

    md, out = get_path(cfg, "models"), []
    for h in fc["horizons"]:
        meta = json.loads((md / f"metadata_h{h}.json").read_text(encoding="utf-8"))
        proba = joblib.load(md / f"drought_cls_h{h}.joblib").predict_proba(X)
        q = np.sort(np.column_stack([joblib.load(md / f"drought_{k}_h{h}.joblib").predict(X)
                                     for k in ("q10", "reg", "q90")]), axis=1)  # tránh phân vị cắt nhau
        out.append(pd.DataFrame({
            "run_month": month, "station": rows_t["station"], "horizon": h,
            "target_month": (pd.Timestamp(f"{month}-01") + pd.DateOffset(months=h)).strftime("%Y-%m"),
            "spei_pred": q[:, 1], "q10": q[:, 0], "q90": q[:, 2],
            "p_drought": proba[:, 0], "p_normal": proba[:, 1], "p_wet": proba[:, 2],
            "cls": decide(proba, meta["tau"]), "tau": meta["tau"], "model_version": meta["model_version"],
        }))
    return pd.concat(out, ignore_index=True)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--month", required=True, help="YYYY-MM")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    setup_logging("predict", cfg)
    try:
        res = forecast_month(cfg, args.month)
    except ValueError as e:
        log.error("%s", e)
        sys.exit(1)
    path = get_path(cfg, "processed") / f"forecast_{args.month}.csv"
    res.round(4).to_csv(path, index=False)
    log.info("đã ghi %s (%d dòng)", path, len(res))


if __name__ == "__main__":
    main()
```

- **Lệnh chạy:**

```bash
PYTHONPATH=src .venv/bin/python -m mekong.forecasting.predict --month 2025-09
PYTHONPATH=src .venv/bin/python -m mekong.forecasting.predict --month 2025-12   # tháng mới nhất
```

- **Kiểm tra:** 39 dòng (13 trạm × 3 horizon); `p_drought + p_normal + p_wet ≈ 1`; `q10 ≤ spei_pred ≤ q90`. Nếu tháng mới nhất báo thiếu đặc trưng (ví dụ lưu lượng GloFAS cập nhật chậm), ghi rõ "dự báo phát hành muộn nhất là tháng có đủ dữ liệu" vào báo cáo. **Không** điền giá trị giả.
- **Test B** (`tests/test_models.py`, bỏ qua nếu chưa có mô hình):

```python
import pytest

from mekong.config import get_path, load_config
from mekong.forecasting.predict import forecast_month

CFG = load_config()
pytestmark = pytest.mark.skipif(not (get_path(CFG, "models") / "metadata_h1.json").exists(),
                                reason="chưa huấn luyện mô hình")


def test_forecast_one_month():
    df = forecast_month(CFG, "2024-02")
    assert len(df) == 39
    probs = df[["p_drought", "p_normal", "p_wet"]].sum(axis=1)
    assert ((probs - 1).abs() < 1e-6).all()
    assert (df["q10"] <= df["spei_pred"]).all() and (df["spei_pred"] <= df["q90"]).all()
```

**Cổng Week 4:** có 12 file mô hình + 3 metadata; `week4_test_results.json`; `TEST_RUN.lock`; h1 đạt E1; test B pass.

## 7. Giai đoạn C: Cảnh báo nguy cơ mặn (Week 5)

### C1. Thu thập nhãn mặn (bắt đầu ngay Week 3)

- **Mục tiêu:** ≥ 150 quan sát độ mặn lớn nhất theo (tỉnh, tháng) trong mùa khô.
- **Nguồn ưu tiên:** bản tin dự báo xâm nhập mặn của Viện Khoa học Thủy lợi miền Nam (SIWRR); thông báo của Sở NN&MT các tỉnh ven biển (Bến Tre, Trà Vinh, Sóc Trăng, Bạc Liêu, Cà Mau, Tiền Giang, Long An, Kiên Giang). Ưu tiên tháng 12–5 của các năm 2016, 2020, 2024, sau đó các năm khác từ 2019.
- **Cách nhập:** mỗi quan sát một dòng trong `data/external/salinity_observations_template.csv`, giữ nguyên header hiện có:

```csv
date,station_salinity,province_id,river,lat,lon,salinity_max_ppt,intrusion_4ppt_km,source,url
2020-03-15,An Thuận,BT,Cổ Chiên,9.98,106.60,15.2,,SIWRR bản tin 12/2020,https://...
```

- **Quy tắc:** `province_id` dùng mã trạm (BT, TV, …); `salinity_max_ppt` đơn vị ‰ (g/l). Số liệu mg/l clorua không quy đổi, để trống và ghi chú vào cột `source`.
- **Kiểm tra hàng tuần:**

```bash
python - <<'EOF'
import pandas as pd
d = pd.read_csv("data/external/salinity_observations_template.csv", parse_dates=["date"])
print(len(d), "quan sát;", d["province_id"].nunique(), "tỉnh;", d["date"].dt.year.value_counts().sort_index().to_dict())
EOF
```

### C2. Xử lý nhãn mặn

- **Phương pháp:** bỏ dòng không có ‰ → khử trùng lặp (cùng trạm đo, cùng ngày, ưu tiên nguồn SIWRR) → gộp theo (tỉnh, tháng) lấy giá trị lớn nhất → gán mức < 1‰ Thấp, 1–4‰ Trung bình, > 4‰ Cao (khớp ngưỡng chịu mặn trong `agri_profile.yaml`).
- **Code:** file mới `src/mekong/salinity/labels.py`:

```python
"""Nhãn mặn theo (tỉnh, tháng) từ các quan sát thu thập tay.

Chạy:  python -m mekong.salinity.labels
Đầu ra: data/processed/salinity_labels.csv  station, date, salinity_max_ppt, level, n_obs, sources
"""
import argparse
import logging

import numpy as np
import pandas as pd

from mekong.config import get_path, load_config, setup_logging

log = logging.getLogger("salinity.labels")
OFFICIAL = "SIWRR"


def to_level(ppt):
    return np.select([ppt < 1, ppt <= 4], ["low", "medium"], default="high")


def build_labels(obs):
    d = obs.dropna(subset=["salinity_max_ppt", "province_id"]).copy()
    d["official"] = d["source"].fillna("").str.contains(OFFICIAL)
    d = (d.sort_values("official", ascending=False)
          .drop_duplicates(["date", "station_salinity"], keep="first"))
    d["month"] = d["date"].dt.to_period("M").dt.to_timestamp()
    g = d.groupby(["province_id", "month"])
    out = g.agg(salinity_max_ppt=("salinity_max_ppt", "max"), n_obs=("salinity_max_ppt", "size"),
                sources=("source", lambda s: "; ".join(sorted(set(s.dropna())))))
    out = out.reset_index().rename(columns={"province_id": "station", "month": "date"})
    out["level"] = to_level(out["salinity_max_ppt"])
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    setup_logging("salinity_labels", cfg)
    obs = pd.read_csv(get_path(cfg, "external") / "salinity_observations_template.csv",
                      parse_dates=["date"])
    lab = build_labels(obs)
    lab.to_csv(get_path(cfg, "processed") / "salinity_labels.csv", index=False)
    log.info("%d quan sát -> %d nhãn (tỉnh, tháng); mức: %s",
             len(obs), len(lab), lab["level"].value_counts().to_dict())


if __name__ == "__main__":
    main()
```

### C3. Chỉ số rủi ro mặn SRI (thuật toán #6)

- **Mục tiêu:** cảnh báo mặn cho 13 tỉnh × tháng × h1–h3, **không cần nhãn**.
- **Công thức** (giống `website_ui/src/api/sri.js`, để UI và backend nhất quán):

```
SRI(tỉnh, t+h) = hệ_số_vùng × [ 0,4·(−z(q_TC_anom))  + 0,3·(−SPEI3(t+h))
                              + 0,2·z(easterly_wind) + 0,1·z(tide_amp_max) ]
hệ_số_vùng = 1,0 (ven biển) | 0,5 (nội đồng); SRI = 0 ngoài mùa khô (tháng đích 6–11)
```

- **Chốt các điểm roadmap cũ còn mơ hồ:**

| Thành phần | Giá trị dùng cho tháng t+h | Lý do |
|------------------------|------------------------|------------------------|
| Lưu lượng Tân Châu | dị thường tại tháng **t** (persistence) | Chưa biết tương lai; dị thường lưu lượng mùa khô có quán tính nhiều tháng |
| SPEI-3 | **dự báo** `spei_pred` (B6) khi vận hành; **quan trắc** tháng t+h khi tính ngưỡng trên train | Ngưỡng cần một phân bố ổn định, không phụ thuộc mô hình |
| Gió chướng | z tại tháng **t** (persistence) | Không có dự báo gió; giữ đơn giản |
| Triều cường | z tại tháng **t+h** | `tide_amp_max` là đại lượng **thiên văn**, tính trước được chính xác |

  z-score tính theo (trạm, tháng trong năm), dùng thống kê **chỉ trên train**. Mức Thấp / TB / Cao theo phân vị **p60 / p85** của SRI mùa khô trên train.
- **Gộp theo 6 tỉnh/thành 2025:** lấy **max** SRI của các trạm thành viên, không lấy trung bình. Đây là phát hiện ở `week3_report.md` mục 8.3.
- **Code:** file mới `src/mekong/salinity/sri.py`:

```python
"""Chỉ số rủi ro mặn (SRI) theo luật cho 13 tỉnh × tháng × h1-h3.

Chạy:  python -m mekong.salinity.sri               # backtest 2019 -> nay, dùng SPEI-3 dự báo
       python -m mekong.salinity.sri --observed    # dùng SPEI-3 quan trắc (kiểm tra định tính)
Đầu ra: data/processed/salinity_risk.csv
  run_month, station, horizon, target_month, sri, flow, drought, wind, tide, dry, level
  reports/sri_thresholds.json   p60, p85 (mùa khô, train)
"""
import argparse
import json
import logging

import joblib
import numpy as np
import pandas as pd

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.preprocess import select_features

log = logging.getLogger("salinity.sri")
W = {"flow": 0.4, "drought": 0.3, "wind": 0.2, "tide": 0.1}
WET = range(6, 12)


def zscore_train(df, col, train_mask):
    """z theo (trạm, tháng trong năm) với mean/std chỉ lấy từ train."""
    m = df["date"].dt.month
    stats = df[train_mask].groupby([df["station"], m])[col].agg(["mean", "std"])
    idx = pd.MultiIndex.from_arrays([df["station"], m])
    mu, sd = stats["mean"].reindex(idx).to_numpy(), stats["std"].reindex(idx).to_numpy()
    return (df[col].to_numpy() - mu) / sd


def compute(cfg, observed=False, start="2019-01"):
    full = pd.read_csv(get_path(cfg, "processed") / "dataset_monthly_full.csv", parse_dates=["date"])
    full = full.sort_values(["station", "date"]).reset_index(drop=True)
    # lấy ma trận đặc trưng TRƯỚC khi thêm cột phụ, để cột phụ không lọt vào đầu vào mô hình
    X = select_features(full, cfg["forecasting"])
    ok = X.notna().all(axis=1)
    train = full["split"] == "train"
    full["z_flow"] = full["q_TC_anom"]          # đã là dị thường chuẩn hóa theo tháng
    full["z_wind"] = zscore_train(full, "easterly_wind", train)
    full["z_tide"] = zscore_train(full, "tide_amp_max", train)
    g = full.groupby("station")
    rows = []
    for h in cfg["forecasting"]["horizons"]:
        d = full.copy()
        d["target"] = d["date"] + pd.DateOffset(months=h)
        d["z_tide_target"] = g["z_tide"].shift(-h)          # thiên văn: biết trước
        d["spei_target_obs"] = g["spei3"].shift(-h)
        if observed:
            d["spei_used"] = d["spei_target_obs"]
        else:
            reg = joblib.load(get_path(cfg, "models") / f"drought_reg_h{h}.joblib")
            d["spei_used"] = np.nan
            d.loc[ok, "spei_used"] = reg.predict(X[ok])
        k = np.where(d["coastal"] == 1, 1.0, 0.5) * (~d["target"].dt.month.isin(WET))
        part = pd.DataFrame({
            "flow": k * W["flow"] * -d["z_flow"],
            "drought": k * W["drought"] * -d["spei_used"],
            "wind": k * W["wind"] * d["z_wind"],
            "tide": k * W["tide"] * d["z_tide_target"],
        })
        rows.append(pd.DataFrame({
            "run_month": d["date"].dt.strftime("%Y-%m"), "station": d["station"], "horizon": h,
            "target_month": d["target"].dt.strftime("%Y-%m"), "split": d["split"],
            **part, "sri": part.sum(axis=1, min_count=4),
            "dry": ~d["target"].dt.month.isin(WET),
        }))
    res = pd.concat(rows, ignore_index=True).dropna(subset=["sri"])
    return res


def thresholds(cfg):
    """p60/p85 của SRI mùa khô trên train, với SPEI-3 quan trắc."""
    obs = compute(cfg, observed=True)
    s = obs[(obs["split"] == "train") & obs["dry"]]["sri"]
    return {"p60": float(s.quantile(0.60)), "p85": float(s.quantile(0.85)), "n": int(len(s))}


def to_level(sri, dry, thr):
    return np.where(~dry, "low", np.where(sri > thr["p85"], "high",
                                          np.where(sri >= thr["p60"], "medium", "low")))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--observed", action="store_true")
    ap.add_argument("--start", default="2019-01")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    setup_logging("sri", cfg)
    thr = thresholds(cfg)
    res = compute(cfg, observed=args.observed)
    res = res[res["run_month"] >= args.start].copy()
    res["level"] = to_level(res["sri"].to_numpy(), res["dry"].to_numpy(), thr)
    name = "salinity_risk_observed.csv" if args.observed else "salinity_risk.csv"
    res.drop(columns="split").round(4).to_csv(get_path(cfg, "processed") / name, index=False)
    (get_path(cfg, "reports") / "sri_thresholds.json").write_text(json.dumps(thr, indent=2))
    log.info("ngưỡng %s; %d dòng; mức: %s", thr, len(res), res["level"].value_counts().to_dict())


if __name__ == "__main__":
    main()
```

- **Makefile:**

```makefile
salinity:   ## nhãn mặn + SRI (dự báo và quan trắc)
	$(RUN) mekong.salinity.labels
	$(RUN) mekong.salinity.sri --observed --start 2015-01
	$(RUN) mekong.salinity.sri
```

- **Kiểm tra:**
  - Ngưỡng `p60`, `p85` khớp gần đúng với `website_ui/src/data/stats.json` (UI tính cùng công thức). Lệch > 0,05 thì phải tìm nguyên nhân trước khi đi tiếp.
  - Mọi dòng có `dry = False` đều có `sri = 0` và `level = low`.

### C4. Kiểm tra định tính (bắt buộc)

- **Mục tiêu:** SRI phải "bắt" được hai đợt mặn lịch sử nặng nhất.
- **Phương pháp:** dùng `salinity_risk_observed.csv` (tách riêng sai số của mô hình hạn). Xét 30 ô = 5 tỉnh (BT, TV, ST, BL, CM) × tháng 2–4 × năm 2016, 2020, ở horizon 1. **Đạt khi ≥ 80% ô ở mức Cao** (≥ 24/30).

```bash
python - <<'EOF'
import pandas as pd
r = pd.read_csv("data/processed/salinity_risk_observed.csv")
sel = r[(r.horizon == 1) & r.station.isin(["BT","TV","ST","BL","CM"])
        & r.target_month.isin([f"{y}-0{m}" for y in (2016, 2020) for m in (2, 3, 4)])]
print(sel.pivot_table(index="station", columns="target_month", values="level", aggfunc="first"))
print(f"Cao: {(sel.level == 'high').sum()}/{len(sel)} = {(sel.level == 'high').mean():.0%}")
EOF
```

- **Nếu không đạt:** in bảng 4 thành phần của các ô bị trượt để biết thành phần nào kéo xuống. Chỉ chỉnh trọng số **có lý do vật lý**, ghi trọng số cũ và mới vào báo cáo, rồi chạy lại. Không chỉnh trọng số theo năm 2024: giữ 2024 làm **ô kiểm tra độc lập**.

### C5. Mô hình mặn có học (chỉ khi đủ nhãn, thuật toán #7, #8)

| Điều kiện | Mô hình | Đánh giá |
|------------------------|------------------------|------------------------|
| ≥ 150 nhãn | Logistic Regression dự báo P(mặn > 4‰), đặc trưng = 4 thành phần SRI + `coastal` | Leave-one-season-out (mỗi mùa khô làm kiểm tra một lần); ROC-AUC, recall mức Cao |
| ≥ 300 nhãn | thêm Random Forest 3 mức | So với Logistic cùng cách đánh giá |
| < 150 nhãn | Không huấn luyện. Báo cáo SRI so với nhãn hiện có (bảng chéo mức SRI × mức quan sát) | Ghi rõ là đánh giá trên mẫu nhỏ |

```python
# đoạn lõi của leave-one-season-out (đặt trong salinity/model.py khi đủ nhãn)
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score

def season(d):            # mùa khô 12/Y-1 .. 5/Y thuộc mùa Y
    return d.dt.year + (d.dt.month == 12)

def loso_auc(df, feats):
    y, s, p = (df["salinity_max_ppt"] > 4).astype(int), season(df["date"]), pd.Series(index=df.index, dtype=float)
    for k in s.unique():
        tr, te = s != k, s == k
        clf = LogisticRegression(class_weight="balanced", max_iter=2000).fit(df.loc[tr, feats], y[tr])
        p[te] = clf.predict_proba(df.loc[te, feats])[:, 1]
    return roc_auc_score(y, p)
```

**Cổng Week 5 (phần C):** `salinity_risk.csv` có 13 tỉnh × mọi tháng từ 2019-01 × 3 horizon; C4 ≥ 80%; ngưỡng đã ghi.

## 8. Giai đoạn D: RAG và hệ khuyến nghị (Week 5–6)

### 8.1. Kiến trúc hai tầng

```
dự báo hạn (B6) + SRI (C3) + agri_profile.yaml
        │
        ▼
 Tầng 1: BỘ LUẬT (services/recommend.py)  ──► danh sách hành động + mức ưu tiên + từ khóa truy hồi
        │                                        (tất định, có test)
        ▼
 Tầng 2: RAG (rag/retrieve.py → rag/generate.py) ──► lời giải thích CHỈ dựa trên tài liệu + trích dẫn
```

LLM **không** quyết định khuyến nghị. Nó chỉ giải thích hành động đã được luật chọn, dựa trên đoạn tài liệu truy hồi được.

### D1. Thu thập kho tri thức (bắt đầu ngay Week 3)

- **Mục tiêu:** ≥ 60 tài liệu, phủ 13 tỉnh và 6 nhóm cây/con trong `agri_profile.yaml`.
- **Nguồn:** khuyến cáo phòng chống hạn mặn của Bộ NN&MT; công văn của Sở NN&MT các tỉnh; bản tin SIWRR; tài liệu kỹ thuật về lúa chịu mặn, tưới sầu riêng, dừa, nuôi tôm.
- **Lưu trữ:** file gốc ở `data/knowledge/raw/<doc_id>.pdf`; mỗi tài liệu một dòng trong `data/knowledge/manifest.csv`:

```csv
doc_id,title,issuer,year,doc_type,provinces,topics,language,file,url
D001,Khuyến cáo ứng phó hạn mặn mùa khô 2023-2024,Bộ NN&PTNT,2023,cong_van,DBSCL,han;man;lua,vi,raw/D001.pdf,https://...
D002,Hướng dẫn tưới sầu riêng mùa mặn,Sở NN&PTNT Bến Tre,2024,ky_thuat,BT,man;sau_rieng,vi,raw/D002.pdf,https://...
```

- **Quy ước:** `provinces` dùng mã trạm nối bằng `;`, hoặc `DBSCL` cho tài liệu cấp vùng. `topics` lấy từ danh sách cố định: `han, man, lua, sau_rieng, dua, tom, nuoc_sinh_hoat, thoi_vu, thuy_loi`.
- **Kiểm tra độ phủ hàng tuần:**

```bash
python - <<'EOF'
import pandas as pd
m = pd.read_csv("data/knowledge/manifest.csv")
print(len(m), "tài liệu")
print(m.provinces.str.split(";").explode().value_counts().to_string())
print(m.topics.str.split(";").explode().value_counts().to_string())
EOF
```

### D2. Xử lý tài liệu và dựng chỉ mục

- **Phương pháp:**
  1. Trích văn bản bằng `pypdf`. Trang không có chữ (PDF scan) được đánh dấu `needs_ocr`, xử lý riêng.
  2. Chuẩn hóa Unicode **NFC**. Bỏ dòng lặp ở > 50% số trang (header/footer), số trang, gạch nối cuối dòng.
  3. Chia đoạn khoảng 350 từ (≈ 450–550 token tiếng Việt), chồng 60 từ.
  4. Embedding `BAAI/bge-m3` (đã chuẩn hóa) → khử trùng lặp các đoạn có cosine > 0,95.
  5. Trong giai đoạn D, chỉ mục lưu ở file (`data/knowledge/index/`). Sang E1 mới nạp vào pgvector, để D không phụ thuộc DB.
- **Code:** file mới `src/mekong/rag/ingest.py`:

```python
"""Trích, làm sạch, chia đoạn, embedding tài liệu trong data/knowledge.

Chạy:  python -m mekong.rag.ingest
Đầu ra: data/knowledge/index/chunks.jsonl, embeddings.npy, needs_ocr.csv
"""
import argparse
import json
import logging
import re
import unicodedata
from collections import Counter

import numpy as np
import pandas as pd
from pypdf import PdfReader
from sentence_transformers import SentenceTransformer

from mekong.config import get_path, load_config, setup_logging

log = logging.getLogger("rag.ingest")
EMBED_MODEL = "BAAI/bge-m3"
CHUNK_WORDS, OVERLAP_WORDS, DUP_COS = 350, 60, 0.95


def clean_pages(pages):
    pages = [unicodedata.normalize("NFC", p) for p in pages]
    lines = Counter(l.strip() for p in pages for l in set(p.splitlines()) if l.strip())
    repeated = {l for l, c in lines.items() if len(pages) > 2 and c > 0.5 * len(pages)}
    out = []
    for p in pages:
        keep = [l for l in p.splitlines() if l.strip() not in repeated and not re.fullmatch(r"\s*\d+\s*", l)]
        text = re.sub(r"-\n(\w)", r"\1", "\n".join(keep))
        out.append(re.sub(r"[ \t]+", " ", text).strip())
    return out


def chunk(words):
    step = CHUNK_WORDS - OVERLAP_WORDS
    return [" ".join(words[i:i + CHUNK_WORDS]) for i in range(0, max(len(words) - OVERLAP_WORDS, 1), step)]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    setup_logging("rag_ingest", cfg)
    kdir = get_path(cfg, "knowledge")
    manifest = pd.read_csv(kdir / "manifest.csv")
    chunks, ocr = [], []
    for doc in manifest.itertuples():
        pages = [p.extract_text() or "" for p in PdfReader(kdir / doc.file).pages]
        ocr += [{"doc_id": doc.doc_id, "page": i + 1} for i, p in enumerate(pages) if len(p.strip()) < 30]
        for page_no, text in enumerate(clean_pages(pages), start=1):
            for j, piece in enumerate(chunk(text.split())):
                if len(piece.split()) >= 40:
                    chunks.append({"chunk_id": f"{doc.doc_id}-p{page_no}-{j}", "doc_id": doc.doc_id,
                                   "title": doc.title, "issuer": doc.issuer, "year": int(doc.year),
                                   "provinces": doc.provinces, "topics": doc.topics,
                                   "page": page_no, "url": doc.url, "text": piece})
    model = SentenceTransformer(EMBED_MODEL)
    emb = model.encode([c["text"] for c in chunks], normalize_embeddings=True, batch_size=16,
                       show_progress_bar=True)
    keep = []
    for i in range(len(chunks)):          # khử trùng lặp gần giống (O(n²) đủ dùng với vài nghìn đoạn)
        if not keep or (emb[keep] @ emb[i]).max() <= DUP_COS:
            keep.append(i)
    out = kdir / "index"
    out.mkdir(exist_ok=True)
    with open(out / "chunks.jsonl", "w", encoding="utf-8") as f:
        for i in keep:
            f.write(json.dumps(chunks[i], ensure_ascii=False) + "\n")
    np.save(out / "embeddings.npy", emb[keep].astype("float32"))
    pd.DataFrame(ocr).to_csv(out / "needs_ocr.csv", index=False)
    log.info("%d tài liệu -> %d đoạn (bỏ %d trùng); %d trang cần OCR",
             len(manifest), len(keep), len(chunks) - len(keep), len(ocr))


if __name__ == "__main__":
    main()
```

- **Kiểm tra:** số đoạn khoảng 15–40 lần số tài liệu; `needs_ocr.csv` < 10% tổng số trang. Mở ngẫu nhiên 5 đoạn trong `chunks.jsonl`: không còn header lặp, dấu tiếng Việt hiển thị đúng.

### D3. Truy hồi lai (thuật toán #9, #10, #11)

- **Phương pháp:**

```
truy vấn + bộ lọc tỉnh
  → BM25 top-20 (tách từ underthesea)        #9
  → bge-m3 cosine top-20                     #10
  → Reciprocal Rank Fusion: Σ 1/(60 + hạng)
  → cross-encoder bge-reranker-v2-m3 → top-5 #11
Nếu lọc theo tỉnh còn < 3 đoạn → nới sang tài liệu cấp vùng (DBSCL).
```

- **Code:** file mới `src/mekong/rag/retrieve.py`:

```python
"""Truy hồi lai BM25 + embedding + RRF + rerank."""
import json
from functools import lru_cache

import numpy as np
from rank_bm25 import BM25Okapi
from sentence_transformers import CrossEncoder, SentenceTransformer
from underthesea import word_tokenize

from mekong.config import get_path, load_config
from mekong.rag.ingest import EMBED_MODEL

RERANK_MODEL = "BAAI/bge-reranker-v2-m3"
K_EACH, K_FINAL, RRF_K = 20, 5, 60


def tokenize(text):
    return word_tokenize(text.lower(), format="text").split()


@lru_cache(maxsize=1)
def load_index():
    kdir = get_path(load_config(), "knowledge") / "index"
    chunks = [json.loads(l) for l in open(kdir / "chunks.jsonl", encoding="utf-8")]
    emb = np.load(kdir / "embeddings.npy")
    bm25 = BM25Okapi([tokenize(c["text"]) for c in chunks])
    return chunks, emb, bm25, SentenceTransformer(EMBED_MODEL), CrossEncoder(RERANK_MODEL)


def _allowed(chunks, province):
    if not province:
        return np.arange(len(chunks))
    local = [i for i, c in enumerate(chunks) if province in str(c["provinces"]).split(";")]
    region = [i for i, c in enumerate(chunks) if "DBSCL" in str(c["provinces"])]
    return np.array(local if len(local) >= 3 else sorted(set(local) | set(region)))


def retrieve(query, province=None, k=K_FINAL):
    chunks, emb, bm25, embedder, reranker = load_index()
    allowed = _allowed(chunks, province)
    if len(allowed) == 0:
        return []
    bm = bm25.get_scores(tokenize(query))[allowed]
    qv = embedder.encode([query], normalize_embeddings=True)[0]
    dense = emb[allowed] @ qv
    fused = {}
    for scores in (bm, dense):
        for rank, j in enumerate(np.argsort(-scores)[:K_EACH]):
            fused[allowed[j]] = fused.get(allowed[j], 0) + 1 / (RRF_K + rank + 1)
    cand = sorted(fused, key=fused.get, reverse=True)[:K_EACH]
    rr = reranker.predict([(query, chunks[i]["text"]) for i in cand])
    order = np.argsort(-rr)[:k]
    return [{**chunks[cand[o]], "rerank": float(rr[o])} for o in order]
```

### D4. Sinh câu trả lời có trích dẫn (thuật toán #12)

- **Phương pháp:**
  - Model `claude-opus-5-5`, gọi qua Anthropic Python SDK. Mỗi đoạn truy hồi gửi dưới dạng **document block** có `citations: {"enabled": True}`. API trả về `cited_text` (đoạn trích nguyên văn) cho từng câu, nên UI hiển thị được nguồn của từng ý.
  - `output_config.effort = "low"` cho hỏi đáp ngắn. **Không** gửi `temperature`/`top_p` (từ 21/10/2026, API trả lỗi 400 nếu gửi).
  - **Prompt caching:** phần cố định (vai trò, quy tắc, bảng ngưỡng chịu mặn từ `agri_profile.yaml`) đặt trong `system` kèm `cache_control`. Cache chỉ có tác dụng khi phần cố định đủ dài (khoảng vài nghìn token trở lên); kiểm tra bằng `usage.cache_read_input_tokens`.
  - **Fallback khi bị từ chối:** bật `fallbacks="default"` (beta `server-side-fallback-2026-07-01`). Luôn kiểm tra `stop_reason` trước khi đọc nội dung.
  - **Không có tài liệu phù hợp** (điểm rerank cao nhất < ngưỡng) thì trả "Chưa có khuyến cáo chính thức trong kho tài liệu" và **không gọi LLM**.
- **Code:** file mới `src/mekong/rag/generate.py`:

```python
"""Sinh câu trả lời CHỈ dựa trên tài liệu truy hồi, kèm trích dẫn (Claude Citations)."""
import anthropic

MODEL = "claude-opus-5-5"
MIN_RERANK = 0.2            # chỉnh trên bộ 40 câu hỏi (D6), không chỉnh theo cảm tính
NO_DOC = "Chưa có khuyến cáo chính thức trong kho tài liệu cho câu hỏi này."

SYSTEM = """Bạn là trợ lý khuyến nông cho Đồng bằng sông Cửu Long, giải thích các khuyến nghị ứng phó hạn và mặn.
Quy tắc:
- Chỉ dùng thông tin trong các tài liệu được cung cấp. Không suy diễn, không đưa con số không có trong tài liệu.
- Nếu tài liệu không đủ để trả lời, nói rõ: "Tài liệu hiện có chưa đề cập nội dung này."
- Trả lời bằng tiếng Việt, ngắn gọn (tối đa 6 câu), ưu tiên hành động cụ thể cho người nông dân.
{agri_table}"""

_client = None


def client():
    global _client
    if _client is None:
        _client = anthropic.Anthropic()        # đọc ANTHROPIC_API_KEY từ môi trường / .env
    return _client


def answer(question, chunks, context="", agri_table=""):
    """chunks: kết quả retrieve(). Trả về dict answer, citations, status."""
    if not chunks or max(c["rerank"] for c in chunks) < MIN_RERANK:
        return {"answer": NO_DOC, "citations": [], "status": "no_document"}
    docs = [{"type": "document",
             "source": {"type": "text", "media_type": "text/plain", "data": c["text"]},
             "title": f'{c["title"]} ({c["issuer"]}, {c["year"]}), tr. {c["page"]}',
             "context": c["chunk_id"],
             "citations": {"enabled": True}} for c in chunks]
    resp = client().beta.messages.create(
        model=MODEL,
        max_tokens=4000,
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        output_config={"effort": "low"},
        system=[{"type": "text", "text": SYSTEM.format(agri_table=agri_table),
                 "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": [*docs,
                                               {"type": "text", "text": f"{context}\n\nCâu hỏi: {question}"}]}],
    )
    if resp.stop_reason == "refusal":
        return {"answer": "Không thể trả lời câu hỏi này.", "citations": [], "status": "refusal"}
    text, cites = [], []
    for block in resp.content:
        if block.type == "text":
            text.append(block.text)
            for c in block.citations or []:
                src = chunks[c.document_index]
                cites.append({"cited_text": c.cited_text, "doc_id": src["doc_id"], "title": src["title"],
                              "page": src["page"], "url": src["url"]})
    status = "ok" if resp.stop_reason == "end_turn" else resp.stop_reason
    return {"answer": "".join(text).strip(), "citations": cites, "status": status,
            "usage": {"input": resp.usage.input_tokens, "output": resp.usage.output_tokens,
                      "cache_read": resp.usage.cache_read_input_tokens}}
```

- **Lệnh thử:**

```bash
echo 'ANTHROPIC_API_KEY=sk-ant-...' >> .env      # một lần; .env đã nằm trong .gitignore
PYTHONPATH=src .venv/bin/python - <<'EOF'
from dotenv import load_dotenv; load_dotenv()
from mekong.rag.retrieve import retrieve
from mekong.rag.generate import answer
q = "Ngưỡng độ mặn an toàn để tưới sầu riêng là bao nhiêu?"
r = answer(q, retrieve(q, province="BT"))
print(r["status"], r["answer"]); [print("-", c["title"], "|", c["cited_text"][:80]) for c in r["citations"]]
EOF
```

### D5. Bộ luật khuyến nghị

- **Phương pháp:** chuyển các luật đang có trong `website_ui/src/api/mock.js` (hàm `rules`) sang Python, **giữ nguyên điều kiện**, để UI xem trước và backend cho cùng kết quả. Đầu vào: cây/con của tỉnh (`agri_profile.yaml`), tháng phát hành, `p_drought` h1–h3 (B6), mức SRI h1–h3 (C3). Mỗi luật có `query` để truy hồi tài liệu giải thích.
- **Thêm theo phát hiện ở `week3_report.md` mục 8.4:** khi xem theo 6 tỉnh/thành 2025, chạy luật cho **từng trạm thành viên** rồi gộp; hành động trùng tiêu đề chỉ giữ mức ưu tiên cao nhất.
- **Code:** file mới `src/mekong/services/recommend.py`:

```python
"""Bộ luật khuyến nghị (tất định). Mỗi hành động kèm truy vấn để RAG giải thích."""
from dataclasses import dataclass, field

import yaml

from mekong.config import get_path, load_config

RANK = {"low": 0, "medium": 1, "high": 2}
LEVEL_VI = {"low": "Thấp", "medium": "Trung bình", "high": "Cao"}


@dataclass
class Action:
    priority: int
    crop: str | None
    title: str
    why: str
    query: str
    sources: list = field(default_factory=list)


def load_agri():
    cfg = load_config()
    return yaml.safe_load(open(get_path(cfg, "external") / "agri_profile.yaml", encoding="utf-8"))


def rules(station, month, p_drought, levels, coastal, agri):
    """p_drought: [h1, h2, h3]; levels: mức SRI [h1, h2, h3]; month: 1..12."""
    tol, crops = agri["salinity_tolerance"], agri["provinces"].get(station, [])
    max_level = max(levels, key=RANK.get)
    lvl, pmax, out = LEVEL_VI[max_level], max(p_drought), []
    if max_level == "high" and "durian" in crops:
        out.append(Action(1, "durian", "Trữ nước ngọt, dừng tưới khi độ mặn > 0,5‰",
                          f"Nguy cơ mặn {lvl}; sầu riêng bị hại từ {tol['durian']['damage']}‰.",
                          "ngưỡng mặn tưới sầu riêng trữ nước ngọt"))
    if RANK[max_level] >= 1 and "rice" in crops:
        out.append(Action(1 if max_level == "high" else 2, "rice",
                          f"Vận hành cống ngăn mặn, chỉ lấy nước khi độ mặn < {tol['rice']['min_safe']}‰",
                          f"Nguy cơ mặn {lvl}; lúa bị hại từ {tol['rice']['damage']}‰.",
                          "vận hành cống ngăn mặn lấy nước tưới lúa"))
    if max_level == "high" and coastal:
        out.append(Action(1, "domestic", "Trữ nước sinh hoạt cho hộ dân vùng ven biển",
                          "Nguy cơ mặn Cao tại tỉnh ven biển; nước sinh hoạt yêu cầu clorua ≤ 250 mg/l.",
                          "trữ nước sinh hoạt mùa mặn"))
    if p_drought[1] >= 0.5 and month in (10, 11) and "rice" in crops:
        out.append(Action(2, "rice", "Xuống giống Đông Xuân sớm để né mặn cuối vụ",
                          f"P(Hạn) ở h2 = {p_drought[1]:.0%} ≥ 50% và đang tháng {month}.",
                          "lịch xuống giống Đông Xuân né mặn"))
    if pmax >= 0.4:
        out.append(Action(2, crops[0] if crops else None,
                          "Tưới tiết kiệm (ướt khô xen kẽ), nạo vét kênh nội đồng trữ nước",
                          f"Xác suất hạn cao nhất trong 3 tháng tới là {pmax:.0%}.",
                          "tưới tiết kiệm ướt khô xen kẽ trữ nước kênh nội đồng"))
    if RANK[max_level] >= 1 and "coconut" in crops:
        out.append(Action(2, "coconut", f"Không tưới dừa bằng nước mặn > {tol['coconut']['damage']}‰",
                          f"Nguy cơ mặn {lvl}; dừa an toàn dưới {tol['coconut']['min_safe']}‰.",
                          "ngưỡng mặn tưới dừa"))
    if "shrimp" in crops:
        out.append(Action(3, "shrimp", f"Theo dõi độ mặn ao nuôi, duy trì "
                                       f"{tol['shrimp']['optimal_low']}–{tol['shrimp']['optimal_high']}‰",
                          "Theo dõi định kỳ cho tôm nước lợ.", "độ mặn ao nuôi tôm nước lợ"))
    if not out:
        out.append(Action(3, crops[0] if crops else None, "Chưa có rủi ro đáng kể — theo dõi bản tin tháng tới",
                          f"Nguy cơ mặn {lvl}, xác suất hạn ≤ {pmax:.0%}.", "theo dõi bản tin hạn mặn"))
    return sorted(out, key=lambda a: a.priority)


def merge_units(action_lists):
    """Gộp hành động của các trạm thành viên (6 tỉnh/thành 2025): trùng tiêu đề giữ ưu tiên cao nhất."""
    best = {}
    for a in (a for lst in action_lists for a in lst):
        if a.title not in best or a.priority < best[a.title].priority:
            best[a.title] = a
    return sorted(best.values(), key=lambda a: a.priority)
```

- **Test** (`tests/test_recommend.py`): mỗi luật có 1 test kích hoạt và 1 test không kích hoạt. Ví dụ:

```python
from mekong.services.recommend import load_agri, rules

AGRI = load_agri()


def titles(**kw):
    base = dict(station="BT", month=3, p_drought=[0.1, 0.1, 0.1], levels=["low"] * 3, coastal=1, agri=AGRI)
    return [a.title for a in rules(**{**base, **kw})]


def test_durian_high_salinity_triggers():
    assert any("sầu riêng" in t or "0,5‰" in t for t in titles(levels=["high", "medium", "low"]))


def test_durian_low_salinity_not_triggered():
    assert not any("0,5‰" in t for t in titles(levels=["low", "low", "low"]))


def test_early_sowing_only_in_oct_nov():
    assert any("Đông Xuân" in t for t in titles(month=10, p_drought=[0.2, 0.6, 0.3]))
    assert not any("Đông Xuân" in t for t in titles(month=3, p_drought=[0.2, 0.6, 0.3]))
```

### D6. Đánh giá RAG

- **Bộ kiểm thử:** `data/knowledge/eval_questions.csv`, gồm 40 câu do nhóm tự soạn **trước khi** chỉnh hệ thống:

```csv
qid,question,province,gold_doc_ids,in_corpus,reference_answer
Q01,Ngưỡng mặn an toàn để tưới sầu riêng?,BT,D002;D014,1,"< 0,5‰ ..."
Q36,Giá lúa ST25 tháng này bao nhiêu?,ST,,0,(phải từ chối)
```

  35 câu trong kho, 5 câu ngoài kho. Phân bố theo chủ đề: mặn ≥ 12, hạn ≥ 8, thời vụ ≥ 6, nước sinh hoạt ≥ 4, cây/con cụ thể ≥ 5.
- **Chỉ số:**

| Chỉ số | Cách tính | Ngưỡng E4 |
|------------------------|------------------------|------------------------|
| Hit@5 | tỉ lệ câu trong kho có ≥ 1 `gold_doc_id` trong top-5 | ≥ 0,80 |
| MRR | trung bình 1/hạng của tài liệu đúng đầu tiên | báo cáo |
| Tỉ lệ có trích dẫn | câu trong kho có ≥ 1 citation | ≥ 0,90 |
| Trích dẫn đúng nguồn | **chấm tay**: `cited_text` thật sự ủng hộ câu trả lời | ≥ 0,90 |
| Từ chối đúng | câu ngoài kho trả `no_document` hoặc nói tài liệu chưa đề cập | ≥ 4/5 |

- **Code:** file mới `src/mekong/rag/evaluate.py`:

```python
"""Đánh giá truy hồi + sinh trên bộ 40 câu hỏi.

Chạy:  python -m mekong.rag.evaluate [--no-llm]
Đầu ra: reports/week6_rag_eval.csv (từng câu), in bảng tổng hợp; cột correct_citation để CHẤM TAY.
"""
import argparse

import pandas as pd
from dotenv import load_dotenv

from mekong.config import get_path, load_config
from mekong.rag.generate import answer
from mekong.rag.retrieve import retrieve


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--no-llm", action="store_true", help="chỉ đánh giá truy hồi (không tốn phí API)")
    args = ap.parse_args(argv)
    load_dotenv()
    cfg = load_config()
    qs = pd.read_csv(get_path(cfg, "knowledge") / "eval_questions.csv")
    rows = []
    for q in qs.itertuples():
        hits = retrieve(q.question, province=q.province)
        gold = set(str(q.gold_doc_ids).split(";")) if q.in_corpus else set()
        ranks = [i + 1 for i, h in enumerate(hits) if h["doc_id"] in gold]
        r = {"qid": q.qid, "in_corpus": q.in_corpus, "hit5": int(bool(ranks)),
             "rr": 1 / ranks[0] if ranks else 0.0, "top_docs": ";".join(h["doc_id"] for h in hits)}
        if not args.no_llm:
            a = answer(q.question, hits)
            r |= {"status": a["status"], "n_citations": len(a["citations"]), "answer": a["answer"],
                  "cited": " || ".join(c["cited_text"][:120] for c in a["citations"]),
                  "correct_citation": ""}                  # điền tay 1/0
        rows.append(r)
    df = pd.DataFrame(rows)
    df.to_csv(get_path(cfg, "reports") / "week6_rag_eval.csv", index=False)
    inc = df[df.in_corpus == 1]
    print(f"Hit@5 {inc.hit5.mean():.3f} | MRR {inc.rr.mean():.3f}")
    if not args.no_llm:
        out = df[df.in_corpus == 0]
        print(f"Có trích dẫn {(inc.n_citations > 0).mean():.3f} | "
              f"Từ chối đúng {(out.status == 'no_document').sum()}/{len(out)} (kiểm tra thêm bằng mắt)")


if __name__ == "__main__":
    main()
```

- **Lệnh chạy:**

```bash
PYTHONPATH=src .venv/bin/python -m mekong.rag.evaluate --no-llm   # chỉnh truy hồi, không tốn phí
PYTHONPATH=src .venv/bin/python -m mekong.rag.evaluate            # một lần cuối (40 lần gọi API)
open reports/week6_rag_eval.csv   # điền cột correct_citation (1/0) rồi tính lại tỉ lệ
```

- **Quy tắc chống "học thuộc bộ kiểm thử":** chỉ chỉnh `MIN_RERANK`, kích thước đoạn và bộ lọc trên **20 câu đầu**. Báo cáo chỉ số trên **cả 40 câu** và riêng 20 câu sau.

**Cổng Week 6:** đạt các ngưỡng E4; `tests/test_recommend.py` pass.

## 9. Giai đoạn E–F: Backend, Web, Deploy (Week 7–8)

### E1. Cơ sở dữ liệu (PostgreSQL 16 + pgvector)

- **Code:** file mới `src/mekong/storage/schema.sql`:

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS stations (
  id TEXT PRIMARY KEY, name TEXT, province_2025 TEXT, lat REAL, lon REAL, coastal SMALLINT);

CREATE TABLE IF NOT EXISTS monthly_features (
  station TEXT REFERENCES stations(id), date DATE, data JSONB, PRIMARY KEY (station, date));

CREATE TABLE IF NOT EXISTS forecasts (
  run_month TEXT, station TEXT REFERENCES stations(id), horizon SMALLINT, target_month TEXT,
  spei_pred REAL, q10 REAL, q90 REAL, p_drought REAL, p_normal REAL, p_wet REAL,
  cls SMALLINT, tau REAL, model_version TEXT, PRIMARY KEY (run_month, station, horizon));

CREATE TABLE IF NOT EXISTS salinity_risk (
  run_month TEXT, station TEXT REFERENCES stations(id), horizon SMALLINT, target_month TEXT,
  sri REAL, flow REAL, drought REAL, wind REAL, tide REAL, dry BOOLEAN, level TEXT,
  PRIMARY KEY (run_month, station, horizon));

CREATE TABLE IF NOT EXISTS metrics (horizon SMALLINT PRIMARY KEY, data JSONB);

CREATE TABLE IF NOT EXISTS doc_chunks (
  chunk_id TEXT PRIMARY KEY, doc_id TEXT, title TEXT, issuer TEXT, year INT, provinces TEXT,
  topics TEXT, page INT, url TEXT, text TEXT, embedding vector(1024));
CREATE INDEX IF NOT EXISTS doc_chunks_hnsw ON doc_chunks USING hnsw (embedding vector_cosine_ops);
```

- **Nạp dữ liệu:** `src/mekong/storage/load.py` đọc các CSV/JSON đã có (`dataset_monthly_full.csv`, `forecast_*.csv`, `salinity_risk.csv`, `week4_test_results.json`, `index/`) và `INSERT … ON CONFLICT DO UPDATE` vào bảng tương ứng. Kết nối qua biến môi trường `DATABASE_URL`.
- **Kiểm tra:**

```bash
docker compose up -d db
psql "$DATABASE_URL" -f src/mekong/storage/schema.sql
PYTHONPATH=src .venv/bin/python -m mekong.storage.load
psql "$DATABASE_URL" -c "SELECT count(*) FROM forecasts; SELECT count(*) FROM salinity_risk; SELECT count(*) FROM doc_chunks;"
```

### E2. API (FastAPI)

- **Nguyên tắc quan trọng nhất:** JSON trả về phải **đúng schema** mà `website_ui/src/api/mock.js` đang trả. Nhờ vậy UI chuyển từ mock sang API thật chỉ bằng một biến môi trường.

| Endpoint | Hàm mock tương ứng | Schema (rút gọn) |
|------------------------|------------------------|------------------------|
| `GET /stations` | `getStations` | `[{id, name, province2025, lat, lon, coastal, crops}]` |
| `GET /forecast?station=&month=` | `getForecast` | `{station, issued, horizons:[{h, target, q50, q10, q90, probs:{drought,normal,wet}, cls, tau, observed}]}` |
| `GET /history?station=&from=&to=` | `getHistory` | `{station, months:[…], spei1:[…], spei3:[…], …, q_TC_anom:[…], oni:[…]}` |
| `GET /salinity-risk?month=` | `getSalinityRisk` | `{month, thresholds:{p60,p85}, labels, items:[{station, horizons:[{h, target, sri, parts:{flow,drought,wind,tide}, dry, level}]}]}` |
| `GET /explain?station=&h=&month=` | `getExplain` | `{station, h, month, base, prediction, values:[{feature, label, raw, shap}]}` |
| `GET /metrics` | `getMetrics` | `{split, classes, target, horizons:[{h, confusion, recall, balanced_accuracy, ci95}], baselines:[{model, ba:[h1,h2,h3]}]}` |
| `GET /recommendations?station=&month=&crop=` | `getRecommendations` | `{station, month, crops, actions:[{id, priority, crop, cropName, title, why, explanation, sources:[{title, source, note, cited_text}]}]}` |
| `POST /chat` | `chat` | body `{message, station, month}` → `{answer, sources:[…], status}` |

- **Code khung:** file mới `src/mekong/api/main.py`:

```python
"""API MekoDrought. Chạy: uvicorn mekong.api.main:app --reload --port 8000"""
import os

import psycopg
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from psycopg.rows import dict_row
from pydantic import BaseModel

from mekong.rag.generate import answer
from mekong.rag.retrieve import retrieve

app = FastAPI(title="MekoDrought API")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
                   allow_methods=["GET", "POST"], allow_headers=["*"])


def db():
    return psycopg.connect(os.environ["DATABASE_URL"], row_factory=dict_row)


@app.get("/forecast")
def forecast(station: str, month: str):
    with db() as conn:
        rows = conn.execute(
            "SELECT f.*, (m.data->>'spei3')::float AS observed FROM forecasts f "
            "LEFT JOIN monthly_features m ON m.station = f.station "
            "AND m.date = to_date(f.target_month || '-01', 'YYYY-MM-DD') "
            "WHERE f.station = %s AND f.run_month = %s ORDER BY f.horizon", (station, month)).fetchall()
    if not rows:
        raise HTTPException(404, f"chưa có dự báo cho {station} tháng {month}")
    return {"station": station, "issued": month, "horizons": [
        {"h": r["horizon"], "target": r["target_month"], "q50": r["spei_pred"], "q10": r["q10"],
         "q90": r["q90"], "probs": {"drought": r["p_drought"], "normal": r["p_normal"], "wet": r["p_wet"]},
         "cls": r["cls"], "tau": r["tau"], "observed": r["observed"]} for r in rows]}


class ChatIn(BaseModel):
    message: str
    station: str | None = None
    month: str | None = None


@app.post("/chat")
def chat(body: ChatIn):
    hits = retrieve(body.message, province=body.station)
    a = answer(body.message, hits, context=f"Tỉnh: {body.station}; tháng phát hành: {body.month}")
    return {"answer": a["answer"], "status": a["status"],
            "sources": [{"title": c["title"], "source": f'{c["doc_id"]}, tr. {c["page"]}',
                         "cited_text": c["cited_text"], "url": c["url"]} for c in a["citations"]]}

# Các endpoint còn lại (/stations, /history, /salinity-risk, /explain, /metrics, /recommendations)
# viết theo cùng mẫu, đúng schema ở bảng trên.
```

- **Test** (`tests/test_api.py`): dùng `fastapi.testclient.TestClient`. Với mỗi endpoint, so **tập khóa** của JSON với tập khóa của mock (`/forecast` có `horizons[0].probs.drought`, …).

### E3. Nối UI với API và sửa 3 điểm UI (từ `week3_report.md` mục 8.5)

```bash
cd website_ui
echo "VITE_API_URL=http://localhost:8000" > .env.local
npm run dev
```

Ba sửa đổi cần làm ở bước này (mô tả, **chưa sửa** ở giai đoạn hiện tại):

| # | File | Thay đổi |
|----|------------------------|------------------------|
| 1 | `src/components/MapView.jsx` (`unitStyle`) | Chế độ hạn: tô theo **lớp `cls`** của bộ phân loại (đã áp τ), 3 màu Hạn / Bình thường / Ẩm. Thang 5 mức McKee chuyển thành thông tin phụ trong tooltip |
| 2 | `src/lib/aggregate.js` (`unitSalinity`) | 6 tỉnh/thành: `sri = Math.max(...)` thay cho `mean(...)`, kèm tên trạm có SRI cao nhất |
| 3 | `src/App.jsx` (`openAdvice`), `AdvicePage.jsx` | Đơn vị 6 tỉnh/thành: gọi `/recommendations` cho mọi trạm thành viên rồi gộp (giống `merge_units`), hoặc cho chọn trạm |

Bổ sung: trang Mô hình hiển thị `ci95` và dấu ✓/✗ cho 4 tiêu chí E1; chú giải mặn ghi "mức theo phân vị SRI"; khung chat hiển thị `cited_text`.

### F1. Docker Compose

- **Code:** `docker-compose.yml` (hiện đang rỗng):

```yaml
services:
  db:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_DB: mekong
      POSTGRES_USER: mekong
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U mekong"]
      interval: 5s
      retries: 10
  api:
    build: { context: ., dockerfile: docker/api.Dockerfile }
    env_file: .env
    environment:
      DATABASE_URL: postgresql://mekong:${POSTGRES_PASSWORD}@db:5432/mekong
    depends_on: { db: { condition: service_healthy } }
    volumes: [./models:/app/models:ro, ./data:/app/data:ro]
  web:
    build: { context: ./website_ui, dockerfile: ../docker/web.Dockerfile, args: { VITE_API_URL: /api } }
    depends_on: [api]
  caddy:
    image: caddy:2
    ports: ["80:80", "443:443"]
    volumes: [./docker/Caddyfile:/etc/caddy/Caddyfile:ro, caddy_data:/data]
    depends_on: [web, api]
volumes: { pgdata: {}, caddy_data: {} }
```

- `docker/api.Dockerfile`:

```dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY src/ src/
COPY config.yaml .
ENV PYTHONPATH=/app/src
CMD ["uvicorn", "mekong.api.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

- `docker/web.Dockerfile`:

```dockerfile
FROM node:20-alpine AS build
WORKDIR /w
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build
FROM nginx:1.27-alpine
COPY --from=build /w/dist /usr/share/nginx/html
```

- `docker/Caddyfile` (thay `mekodrought.example.vn` bằng tên miền thật; Caddy tự lấy chứng chỉ HTTPS):

```text
mekodrought.example.vn {
  handle_path /api/* {
    reverse_proxy api:8000
  }
  reverse_proxy web:80
}
```

- **Kiểm tra:** `docker compose up -d --build && docker compose ps` (4 dịch vụ `running`/`healthy`); `curl -s https://<tên miền>/api/forecast?station=BT&month=2025-09 | head`.

### F2. CI (GitHub Actions)

- `.github/workflows/ci.yml`:

```yaml
name: ci
on: [push, pull_request]
jobs:
  python:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.13" }
      - run: pip install -r requirements.txt
      - run: PYTHONPATH=src pytest -q     # test cần dữ liệu/mô hình sẽ tự skip
  web:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: website_ui } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "20" }
      - run: npm ci && npm run build
```

### F3. Job cập nhật hàng tháng

- **Makefile:**

```makefile
monthly:    ## cập nhật dữ liệu + dự báo + SRI + nạp DB cho tháng mới nhất
	$(MAKE) data
	$(RUN) mekong.forecasting.predict --month $$(date -v-1m +%Y-%m 2>/dev/null || date -d "-1 month" +%Y-%m)
	$(RUN) mekong.salinity.sri
	$(RUN) mekong.storage.load
```

- **Cron trên VPS:** chạy ngày 10 hằng tháng, sau khi ERA5 và ONI đã cập nhật:

```bash
crontab -e
# 0 3 10 * * cd /srv/mekodrought && make monthly >> logs/monthly.log 2>&1
```

- **Lưu ý:** `make monthly` **không** huấn luyện lại mô hình. Muốn huấn luyện lại phải đi lại B2–B4, và tập test khi đó phải là dữ liệu mới chưa từng dùng.

**Cổng Week 8:** URL public HTTPS; CI xanh; `make monthly` chạy thành công một lần trên VPS; scorecard (mục 10.6) đã chạy.

## 12. Rủi ro và phương án dự phòng

| Rủi ro | Dấu hiệu sớm | Phương án (làm lần lượt, dừng khi đạt) |
|------------------------|------------------------|------------------------|
| h2 không đạt BA 0,60 | A11: linear h2 < 0,55; B3: BA val h2 < 0,58 | (1) thêm `spei3 − spei3_lag1`, `spei1 − spei1_lag1`; (2) tương tác `month_sin/cos × oni_lag2`; (3) trung bình SPEI-3 của 13 trạm tại tháng t; (4) báo cáo trung thực: cam kết h1, phân tích h2. Mọi thay đổi chỉ đánh giá trên CV/val |
| Thiếu tài liệu RAG | < 30 tài liệu cuối Week 4 | Ưu tiên tài liệu cấp vùng (bao nhiều tỉnh); giảm phạm vi E4 về 6 nhóm cây/con chính; bộ câu hỏi bám sát kho thực có |
| Thiếu nhãn mặn | < 150 cuối Week 5 | Bỏ C5; đánh giá SRI bằng C4 + bảng chéo với nhãn hiện có; ghi rõ giới hạn |
| Dữ liệu tháng mới thiếu (GloFAS chậm) | `predict` báo thiếu đặc trưng | Phát hành dự báo từ tháng gần nhất có đủ dữ liệu, hiển thị rõ "tháng phát hành" trên UI |
| Chi phí / giới hạn API Claude | lỗi 429, chi phí tăng | Cache phần cố định; `effort="low"`; chỉ gọi LLM khi rerank đạt ngưỡng; đánh giá truy hồi bằng `--no-llm` |
| Trễ tiến độ Week 7–8 | Week 6 chưa qua cổng | Deploy bản UI + API chỉ đọc CSV (bỏ qua DB), giữ pgvector cho bản sau |

## 13. Checklist cuối mỗi tuần

```text
[ ] make check-raw thoát 0
[ ] make test pass (ghi số test)
[ ] Cổng kiểm tra của tuần (mục 3) đạt — nếu không: ghi phương án mục 12 đã chọn
[ ] Số tài liệu RAG: … / 60     Số nhãn mặn: … / 150
[ ] Chạy scorecard (từ Week 4): … / 100
[ ] Cập nhật docs/weekN_report.md: việc đã làm, số liệu thật, sai khác so với kỳ vọng
[ ] Commit + merge nhánh tuần vào main
```

\newpage

# Phần III. Phương án cải tiến

Mỗi phương án ghi rõ vấn đề nó giải quyết (mã PT). Thứ tự ưu tiên và lịch áp dụng nằm ở CT9. Các chỗ cần sửa trong kế hoạch Phần II nằm ở CT10.

## CT1. Dataset

| Ưu tiên | Đề xuất | Lợi ích kỳ vọng | Công sức |
|--------|------------------------|------------------------|--------|
| Cao | **Kéo dài dữ liệu tới 2026-09 ngay tuần 3**, dùng 2025-10 → 2026-09 làm holdout ngoài thời gian thay cho T2 tháng 12 | Thêm 12 tháng đánh giá sớm 6 tuần; tránh mâu thuẫn M2, M3 | Thấp |
| Cao | **Lưu lượng thượng nguồn và Biển Hồ**: GloFAS tại Kratie đã có; thêm mưa trung bình lưu vực Mekong (Lào, Thái Lan, Campuchia) và mực nước Tân Châu, Châu Đốc từ cổng dữ liệu MRC | Mang tín hiệu dẫn trước 1–3 tháng cho hạn thủy văn và mặn | Trung bình |
| Cao | **Trung bình theo diện tích tỉnh** thay vì một điểm lưới: ERA5-Land 0,1° hoặc nhiều ô ERA5 trong ranh giới tỉnh | Giảm nhiễu một ô lưới; đúng với đơn vị hiển thị trên bản đồ | Trung bình |
| Trung bình | **Mưa vệ tinh CHIRPS hoặc GPM IMERG** làm nguồn thứ hai, so với ERA5; cân nhắc trộn | ERA5 có sai số mưa đối lưu nhiệt đới; kiểm chứng độc lập cho "sự thật" | Trung bình |
| Trung bình | **Mục tiêu phụ**: SPEI-1 tháng t+h (không chồng lấn) và chỉ số dòng chảy chuẩn hóa SSI tại Tân Châu | Đo đúng năng lực dự báo; gắn với hạn thủy văn | Thấp |
| Trung bình | **Nhãn mặn dạng liên tục**: chiều dài xâm nhập ranh 4‰ trên 7 cửa sông | Ít điểm đo hơn nhưng nhất quán; dùng được hồi quy | Trung bình |
| Thấp | **Quản lý phiên bản dữ liệu**: DVC hoặc manifest mở rộng cho cả `processed/` và dữ liệu ngoài theo ngày tải | Tái lập kết quả; truy vết hiệu chỉnh hồi tố | Thấp |

## CT2. Đặc trưng

- **Tín hiệu ENSO dài hơn.** Ảnh hưởng của El Niño lên mùa khô ĐBSCL thường trễ 3–6 tháng (đỉnh El Niño tháng 12 dẫn đến hạn tháng 2–4). Hiện chỉ có `oni_lag2/3`. Thêm Niño 3.4 lag 1–6, và xu hướng ONI (chênh lệch 3 tháng).
- **Dự báo mùa động lực làm đặc trưng.** Dị thường mưa và nhiệt độ dự báo 1–3 tháng từ Copernicus C3S (ECMWF SEAS5, đa hệ thống) hoặc NMME tại 13 tỉnh. Đây là nguồn thông tin mới **duy nhất** cho h2, h3 mà quan trắc quá khứ không có. Có thể chỉ dùng từ 1993 (giai đoạn hindcast của C3S).
- **Đặc trưng vùng.** SPEI-3 trung bình 13 trạm và độ lệch của từng trạm so với trung bình. Roadmap đã nêu ở phương án dự phòng; nên đưa vào ngay.
- **Đặc trưng xu hướng.** `spei3 − spei3_lag1`, `sm_28_100` chênh so với cùng kỳ. Đã có trong phương án dự phòng; nên thử ngay trên CV.
- **Giảm đặc trưng thừa.** 14 biến × 3 lag tạo nhiều cột tương quan cao. Dùng permutation importance trên CV và giữ khoảng 25–35 cột.

## CT3. Giải thuật dự báo hạn

| Đề xuất | Mô tả | Lý do |
|------------------------|------------------------|------------------------|
| Baseline mạnh hơn | **Damped persistence**: SPEI-3(t+h) = ρ(h, tháng) × SPEI-3(t), ρ ước lượng trên train. **ARX**: hồi quy tuyến tính trên SPEI trễ và ONI | Với 258 tháng train, mô hình ít tham số thường khó bị vượt. Nếu ML không hơn ARX thì cần biết sớm |
| Một mô hình xác suất chung | Dự báo **phân phối** SPEI-3(t+h): NGBoost (phân phối chuẩn), Quantile Regression Forest, hoặc hồi quy + phân phối sai số thực nghiệm theo mùa. Suy ra P(Hạn) = P(SPEI ≤ −1), lớp và q10–q90 từ cùng một phân phối | Bản đồ, đồ thị, SHAP và luật khuyến nghị nhất quán; bỏ được lỗi sắp xếp phân vị |
| Hồi quy thứ tự | Logistic thứ tự (cumulative link) cho 3 lớp Hạn < BT < Ẩm | Tôn trọng thứ tự lớp; ít tham số hơn softmax 3 lớp |
| Khoảng tin cậy có đảm bảo | **Conformalized quantile regression** hiệu chỉnh trên OOF của CV, theo mùa | Độ phủ 80% được đảm bảo thống kê, không phụ thuộc mô hình |
| Gộp horizon | Một mô hình với horizon là đặc trưng, hoặc ràng buộc h2 ≥ h3 về độ tin cậy | Gấp 3 lượng dữ liệu cho mỗi mô hình |
| Ràng buộc đơn điệu | LightGBM hoặc XGBoost với `monotone_constraints` cho SPEI trễ, độ ẩm đất (dương), ONI (âm) | Hợp lý vật lý; giảm quá khớp; dễ bảo vệ khi trình bày |
| Ensemble đơn giản | Trung bình xác suất của tuyến tính và cây | Thường ổn định hơn chọn một mô hình theo val nhỏ |
| Học sâu | LSTM, TCN, ConvLSTM | **Không khuyến nghị** với khoảng 258 tháng. Chỉ thử nếu có dữ liệu lưới không gian đầy đủ và thời gian dư |

## CT4. Hiệu chỉnh xác suất và ngưỡng quyết định

1. Sinh **dự báo out-of-fold** trên 9 fold thời gian 2010–2018 (đã có trong A9). Thêm val 2019–2021 làm fold thứ 10 để đủ cả giai đoạn hạn mạnh.
2. Hiệu chỉnh bằng **Platt hoặc temperature scaling** trên OOF (ít tham số hơn isotonic). Chỉ dùng isotonic khi OOF trên 2.000 dòng.
3. Chọn τ trên OOF theo **tỉ số chi phí–thiệt hại** của người dùng (bỏ sót hạn tốn kém hơn báo động giả), thay cho ràng buộc cứng recall ≥ 0,60. Báo cáo đường cong precision–recall để người đọc thấy đánh đổi.
4. Sau khi chốt cấu hình, **fit lại trên toàn bộ dữ liệu đến 2021** để đánh giá test, và **đến 2025-09** để vận hành. Hiệu chỉnh và τ vẫn hợp lệ vì được học trên OOF, không phụ thuộc một tập val cố định.
5. Theo dõi **dịch chuyển tỉ lệ lớp**: so tần suất Hạn dự báo trung bình với tần suất climatology theo mùa, ENSO.

## CT5. Cảnh báo nguy cơ mặn

- Đặt ngưỡng p60/p85 trên **SRI dựng từ SPEI dự báo OOF**, không phải SPEI quan trắc (PT3.7).
- Thêm lưu lượng **Kratie trễ 1–2 tháng** vào thành phần dòng chảy; Kratie dẫn trước Tân Châu khoảng vài ngày đến vài tuần.
- Khi có nhãn: học trọng số bằng **logistic có ràng buộc dấu**, so với trọng số chọn tay bằng leave-one-season-out. Báo cáo cả ROC-AUC và **weighted kappa** giữa mức SRI và mức quan sát.
- Gắn khuyến nghị với **xác suất vượt ngưỡng của từng cây** (sầu riêng 0,5‰, lúa 2‰, dừa 4‰) thay vì 3 mức chung (M8).
- Dùng các năm 2016, 2020 để chỉnh, **2024 và mùa khô 2025–2026** để kiểm tra độc lập.

## CT6. RAG và hệ khuyến nghị

| Thành phần | Đề xuất |
|------------------------|------------------------|
| Chia đoạn | Theo cấu trúc văn bản (Chương, Điều, Khoản, mục đánh số), cho phép vắt trang; giữ tiêu đề cha trong mỗi đoạn |
| Siêu dữ liệu | Thêm `effective_date`, `status` (còn hiệu lực hay không), cơ quan ban hành theo tên sau sáp nhập 2025 |
| Truy hồi | Ưu tiên tài liệu mới hơn khi điểm gần bằng nhau; mở rộng truy vấn bằng từ đồng nghĩa địa phương (gió chướng, nước lợ, độ mặn ‰ và g/l) |
| Tải mô hình | Tính sẵn embedding; nạp mô hình khi khởi động container thay vì lần gọi đầu; cân nhắc bỏ reranker nếu Hit@5 trên 20 câu đầu không giảm |
| Sinh câu trả lời | Sinh trước giải thích cho mọi (tỉnh, tháng, hành động) trong job tháng; chat chỉ gọi LLM cho câu hỏi tự do |
| Prompt caching | Chỉ bật khi phần cố định vượt ngưỡng tối thiểu của model; nếu không, bỏ tiêu chí R7 khỏi nghiệm thu |
| Đánh giá | Một phần câu hỏi do người ngoài nhóm soạn; tăng câu ngoài kho lên 10–15; hai người chấm độc lập cột `correct_citation`, báo cáo Cohen's κ |
| Bộ luật | Đưa luật ra file YAML dùng chung cho UI và backend; mỗi luật ghi nguồn khuyến cáo chính thức |

## CT7. Nghiệm thu và đánh giá

**Bộ chỉ số theo chuẩn kiểm định dự báo mùa** (khuyến nghị bổ sung vào mục 10.2):

| Nhóm | Chỉ số | Ý nghĩa |
|------------|------------------------|------------------------|
| Xác suất nhiều lớp | **RPSS** so với climatology xác suất | Chỉ số chính cho dự báo 3 lớp có thứ tự |
| Sự kiện hạn | ROC-AUC, PR-AUC, Brier skill, biểu đồ reliability | Phù hợp lớp hiếm 7–22% |
| Quyết định | Peirce skill score (PSS), Heidke skill score (HSS) | Không bị lệch bởi tỉ lệ lớp như accuracy |
| Hồi quy | Skill RMSE so với damped persistence; CRPS cho phân phối | So với baseline mạnh, không chỉ persistence thô |
| Khoảng | Độ phủ q10–q90 theo mùa và theo ENSO | Phát hiện khoảng quá hẹp mùa khô |
| So sánh | **Bootstrap theo cặp của hiệu số** (mô hình trừ baseline) theo khối tháng, hoặc kiểm định Diebold–Mariano | Kết luận "hơn baseline" có ý nghĩa thống kê, không chỉ so hai CI riêng |

**Thiết kế đánh giá đề xuất:**

1. **Rolling-origin hindcast 2010 → 2025-09.** Mỗi năm Y, huấn luyện trên dữ liệu trước Y (có khoảng đệm 3 tháng), dự báo 12 tháng của Y. Được khoảng 190 tháng phát hành, gồm các đợt hạn 2010, 2015–2016, 2019–2020, 2023–2024. Đây là con số chính cho E1.
2. **Holdout khóa 2022-01 → 2025-09** giữ nguyên như roadmap, chạy một lần, dùng làm xác nhận.
3. **Holdout ngoài thời gian 2025-10 → 2026-09**, tải ngay tuần 3, khóa bằng SHA-256, chỉ mở sau khi đóng băng.
4. **Dự báo tiến thật** phát hành 2026-10, 2026-11 kèm commit có dấu thời gian.
5. **Phân tích theo sự kiện**: với 2016, 2020, 2024, bảng P(Hạn) h1–h3 theo tháng phát hành, xem mô hình cảnh báo trước bao nhiêu tháng.
6. **Đăng ký trước** chỉ số, ngưỡng và quy tắc kết luận bằng một git tag trước khi chạy test (roadmap đã có ý này ở 11.3; nên làm sớm hơn, ngay cuối tuần 3).

**Điều chỉnh tiêu chí E1:**

| Tiêu chí hiện tại | Đề xuất |
|------------------------|------------------------|
| E1a: BA h1 ≥ 0,60 | Giữ, và thêm điều kiện RPSS h1 > 0 so với climatology xác suất |
| E1b: recall Hạn h1 ≥ 0,60 | Giữ, nhưng tính trên rolling-origin (nhiều đợt hạn) thay vì chỉ 42 mẫu test |
| E1c: BA h2 ≥ 0,60 | Đổi thành: skill h2 so với damped persistence > 0 với CI 95% không chứa 0 |
| E1d: BA h3 > Persistence và Climatology | Đổi baseline thành climatology **xác suất** và damped persistence; chấm bằng RPSS |

**Scorecard.** Tách hai phần: **(a) KPI kỹ thuật** đo tự động từ file kết quả, và **(b) hạng mục tự đánh giá** (W1–W6, chấm trích dẫn) có minh chứng là ảnh chụp hoặc log. Làm rõ quy tắc "trừ 10 điểm E1 khi quy đổi" ở 11.9 bằng công thức cụ thể.

## CT8. Kỹ thuật và vận hành

- `period.end: auto` và job tháng tự xác định tháng phát hành theo dữ liệu đầy đủ mới nhất.
- Snapshot dữ liệu ngoài theo ngày tải, log độ lệch so với lần trước (G3) mỗi tháng.
- Lưu mô hình bằng GitHub Release hoặc LFS, kèm `FROZEN.sha256`.
- Docker: torch bản CPU, volume cache cho mô hình HuggingFace, healthcheck cho API, cấu hình nginx fallback SPA.
- API: giới hạn tần suất `/chat`, CORS theo tên miền, log chi phí `usage` theo ngày.
- CI: `requirements-ci.txt` nhẹ, dữ liệu tổng hợp cho test, chạy lint và build web.

## CT9. Đề xuất điều chỉnh lịch và ưu tiên

**Phân loại phạm vi (MoSCoW):**

| Mức | Hạng mục |
|--------|------------------------|
| Must | Dữ liệu model-ready; h1 đạt E1 với skill > 0 so với persistence; SRI có ngưỡng và C4; UI chạy với dữ liệu thật; deploy HTTPS |
| Should | h2 có skill dương; RAG có trích dẫn đạt Hit@5 ≥ 0,8; job hàng tháng; nghiệm thu holdout 2025-10 → 2026-09 |
| Could | Mô hình mặn có học (C5); dự báo mùa C3S làm đặc trưng; CHIRPS; reranker |
| Won't (đợt này) | Học sâu; dữ liệu lưới không gian đầy đủ; tài khoản người dùng |

**Lịch điều chỉnh:**

| Tuần | Thay đổi so với roadmap |
|------------|------------------------|
| 3 (26/10 – 01/11) | Sửa `.gitignore`. Chép code A4–A10 vào repo. **Chụp snapshot**, chặn `test_end`, rồi kéo dữ liệu tới 2026-09 và khóa holdout ngoài thời gian. Thêm baseline damped persistence và ARX vào A11. Đăng ký trước chỉ số bằng git tag |
| 4 (02/11 – 08/11) | B2 kèm sinh OOF; hiệu chỉnh và τ trên OOF; rolling-origin hindcast; test khóa một lần; fit lại mô hình vận hành đến 2025-09; đóng băng |
| 5 (09/11 – 15/11) | Phát hành live 2026-10 (10/11). SRI với ngưỡng từ SPEI dự báo OOF; C4; ingest RAG chia theo cấu trúc |
| 6 (16/11 – 22/11) | Truy hồi, sinh câu trả lời, bộ luật YAML dùng chung; đánh giá RAG với câu hỏi từ người ngoài |
| 7 (23/11 – 29/11) | DB, API (có giới hạn tần suất), nối UI; sinh trước giải thích khuyến nghị |
| 8 (30/11 – 06/12) | Docker (torch CPU), CI nhẹ, VPS ≥ 8 GB RAM, job tháng với `period.end: auto`. Không thêm tính năng mới |
| Nghiệm thu (08/12 – 28/12) | Phát hành live 2026-11; chấm holdout ngoài thời gian và hai dự báo live; scorecard; báo cáo |

## CT10. Danh sách sửa roadmap cụ thể

| # | Vị trí trong `ROADMAP_WEEK3.md` | Sửa |
|----|------------------------|------------------------|
| 1 | Mục 3, A11, B3–B4, mục 13 | "mục 11" → "mục 12"; bỏ "B7" |
| 2 | Mục 2 (E1) | Đổi tên và định nghĩa E1 theo bảng ở CT7 |
| 3 | Mục 2 (dòng ước tính 70%) | Bỏ, thay bằng "đo bằng scorecard từ tuần 4" |
| 4 | A11 | Thêm damped persistence, ARX, climatology xác suất; bảng kết quả 15 dòng thay vì 9 |
| 5 | B3 bước 2–4 | Hiệu chỉnh và τ trên OOF; fit lại trên toàn bộ dữ liệu trước test; thêm bước fit mô hình vận hành |
| 6 | B6 `predict.py` | Không sắp xếp chung `reg` với phân vị; dùng một mô hình phân phối hoặc conformal |
| 7 | B5 | Ghi rõ SHAP giải thích SPEI-3 dự báo, hoặc tính SHAP cho P(Hạn) |
| 8 | C2, D5 | Khuyến nghị theo ngưỡng ‰ của từng cây |
| 9 | C3 `thresholds()` | Ngưỡng trên SRI dựng từ SPEI dự báo OOF |
| 10 | D2 | Chia đoạn theo cấu trúc văn bản; thêm `effective_date`, `status` |
| 11 | D6 | Tăng câu ngoài kho lên 10–15; người ngoài soạn câu hỏi; hai người chấm |
| 12 | 10.4 R7 | Bỏ hoặc điều kiện hóa theo độ dài phần cố định |
| 13 | E2 | Thêm giới hạn tần suất, CORS theo tên miền cho `/chat` |
| 14 | F1 | torch CPU, volume cache mô hình, fallback SPA, RAM tối thiểu |
| 15 | F3 | `period.end: auto`; snapshot dữ liệu ngoài theo ngày **[Đã sửa một phần 27/10]** |
| 16 | 11.2 | T2 đổi tên thành holdout ngoài thời gian; bỏ câu "dữ liệu chưa tồn tại" **[Đã sửa 27/10]** |
| 17 | 11.5, 11.10 | Chuyển snapshot và `freeze-raw` lên trước 10/11 **[Đã sửa 27/10]** |
| 18 | 4. Quy ước chung | Thêm quy ước `.gitignore` và nơi lưu mô hình |

\newpage

# Phần IV. Kiểm nghiệm và nghiệm thu sau đồ án

Phần này gồm hai lớp kiểm nghiệm. **Mục 10** kiểm nghiệm trên dữ liệu quá khứ: dataset, chỉ số mô hình, cảnh báo mặn, RAG, web và scorecard. **Mục 11** nghiệm thu trên dữ liệu crawl mới sau khi mô hình đã đóng băng, đến thời điểm báo cáo 31/12/2026. Các chỉ số và thiết kế đánh giá bổ sung (rolling-origin, RPSS, PSS, CRPS, bootstrap theo cặp) nằm ở **CT7**. Nên áp dụng chúng **trước** khi chạy test một lần ở B4.

**Trình tự kiểm nghiệm tổng hợp:**

| Thời điểm | Việc | Mục | Bằng chứng |
|------------------------|------------------------|----|------------------------|
| Cuối tuần 3 | Kiểm nghiệm dataset D1–D9; đăng ký trước chỉ số và ngưỡng bằng git tag | 10.1, CT7 | log `OK`, tag |
| Tuần 4 | Rolling-origin hindcast; test khóa chạy một lần; chấm E1 | CT7, 10.2 | `week4_test_results.json`, `TEST_RUN.lock` |
| ≤ 08/11 | Đóng băng mô hình; chặn tập test bằng `test_end` | 11.3, 11.4 | `FROZEN.sha256`, tag `model-v1` |
| 10/11 | Snapshot → crawl đến 2026-10 → `freeze-raw` → dự báo live 2026-10 | 11.5, 11.7 | commit dự báo + sha256 |
| Tuần 5–8 | Kiểm nghiệm mặn S1–S6, RAG R1–R7, web W1–W6; scorecard hằng tuần | 10.3–10.6 | `scorecard.json` |
| 08–10/12 | Crawl đến 2026-11 → dự báo live 2026-11 → `verify_forward` | 11.5, 11.6 | `forward_verification.json` |
| 10–28/12 | Nghiệm thu mặn, khuyến nghị; scorecard cuối; bảng kết luận | 11.8, 11.9 | báo cáo cuối |
| 2/2027 | Kiểm tra lại sau khi ERA5T được hiệu chỉnh | 11.10 | phụ lục |

## 10. Kiểm nghiệm: dataset, chỉ số và mức độ thành công

Mục này trả lời ba câu hỏi: **(1) dữ liệu có đúng không, (2) chỉ số mô hình có đáng tin không, (3) đồ án thành công đến mức nào.** Kết quả của mọi bước dưới đây được dán vào báo cáo cuối kèm ngày chạy.

### 10.1. Kiểm nghiệm dataset

| # | Kiểm tra | Lệnh / cách làm | Kỳ vọng |
|----|------------------------|------------------------|------------------------|
| D1 | Dữ liệu thô không bị sửa | `make check-raw` | 94 file, 0 đổi, 0 mất, thoát 0 |
| D2 | Chất lượng dữ liệu ngày | `make validate` | 0 ERROR (8 WARN đã biết) |
| D3 | Kích thước, NaN, độ phủ | đoạn mã dưới | 4446 × 94; 0 NaN; 13 trạm × 342 tháng liên tục |
| D4 | Chia tập | đoạn mã dưới | train 3354 / val 429 / test 585; khoảng thời gian đúng; không chồng lấn |
| D5 | SPEI chuẩn | `reports/spei_sanity.csv` | trên giai đoạn chuẩn: \|mean\| ≤ 0,1; std 0,9–1,1; tỉ lệ ≤ −1 khoảng 0,12–0,20 |
| D6 | SPEI khớp sự kiện thật | đoạn mã dưới | SPEI-3 tháng 3/2016 và 3/2020 ≤ −1 ở ≥ 8/13 trạm |
| D7 | Nhãn đúng | `make test` (`test_label_counts_h1`, `test_lags_look_back_labels_look_forward`) | pass |
| D8 | Không rò rỉ | `make test` (`test_feature_columns_no_leak`); kiểm tra tay: không cột nào trong `features_raw` của `feature_list_h1.json` là `oni`, `dmi`, `target_*` | pass |
| D9 | Tái lập | chạy `make build && make preprocess` lần hai, so `sha256sum` của `model_input_h*.csv` | trùng khớp |

```bash
PYTHONPATH=src .venv/bin/python - <<'EOF'
import pandas as pd
ml = pd.read_csv("data/processed/dataset_monthly_ml.csv", parse_dates=["date"])
full = pd.read_csv("data/processed/dataset_monthly_full.csv", parse_dates=["date"])
def check(name, cond): print("OK  " if cond else "LỖI", name)
check("D3 kích thước 4446 × 94", ml.shape == (4446, 94))
check("D3 không NaN", ml.drop(columns=["split"]).isna().sum().sum() == 0)
per = ml.groupby("station")["date"].agg(["count", "min", "max"])
check("D3 13 trạm × 342 tháng", len(per) == 13 and (per["count"] == 342).all())
check("D3 tháng liên tục", ml.groupby("station")["date"].apply(lambda s: s.diff().dt.days.dropna().between(28, 31).all()).all())
n = ml["split"].value_counts().to_dict()
check(f"D4 chia tập {n}", (n.get("train"), n.get("val"), n.get("test")) == (3354, 429, 585))
rng = ml.groupby("split")["date"].agg(["min", "max"])
check("D4 train < val < test", rng.loc["train", "max"] < rng.loc["val", "min"] and rng.loc["val", "max"] < rng.loc["test", "min"])
for ev in ("2016-03-01", "2020-03-01"):
    k = (full.loc[full["date"] == ev, "spei3"] <= -1).sum()
    check(f"D6 SPEI-3 {ev[:7]} hạn ở {k}/13 trạm", k >= 8)
EOF
```

**Nếu D6 không đạt:** đây là cảnh báo về chất lượng ERA5 ở ĐBSCL, không phải lỗi code. Ghi vào báo cáo kèm bảng SPEI-3 theo trạm của hai tháng đó.

### 10.2. Kiểm nghiệm chỉ số mô hình dự báo hạn

**Nguyên tắc để chỉ số đáng tin:**

1. **Một lần trên test:** có `reports/TEST_RUN.lock`; báo cáo ghi thời điểm trong file lock. Nếu đã chạy lại bằng `--force-test`, phải báo cáo **cả hai** kết quả.
2. **So với mốc:** mọi con số luôn đặt cạnh Persistence và Climatology trên **cùng tập test**.
3. **Khoảng tin cậy:** BA và recall Hạn báo kèm CI 95% (block bootstrap theo tháng). Test chỉ có 42 mẫu Hạn, nên recall dao động khoảng ±0,15. Nếu cận dưới CI < 0,60 thì ghi "đạt điểm, chưa chắc chắn về thống kê".
4. **Theo nhóm:** BA theo vùng và mùa (`by_group_ba`). Nếu BA mùa khô < 0,5 dù BA tổng ≥ 0,6, phải nêu rõ, vì mùa khô mới là mùa người dùng cần cảnh báo.
5. **Độ tin cậy xác suất:** Brier score của P(Hạn) và độ phủ của khoảng q10–q90 (lý tưởng ≈ 0,80).

**Đoạn mã chấm E1 từ kết quả thật:**

```bash
python - <<'EOF'
import json
r = json.load(open("reports/week4_test_results.json"))
def line(ok, txt): print("✓" if ok else "✗", txt)
for h in ("h1", "h2", "h3"):
    m, ci = r[h]["model"], r[h]["model_ci95"]
    print(f"{h}: {r[h]['classifier']} τ={r[h]['tau']} | BA {m['balanced_accuracy']:.3f} "
          f"[{ci['balanced_accuracy'][1]:.3f}, {ci['balanced_accuracy'][2]:.3f}] | "
          f"recall Hạn {m['drought_recall']:.3f} | Persistence {r[h]['persistence']['balanced_accuracy']:.3f} "
          f"| Climatology {r[h]['climatology']['balanced_accuracy']:.3f} | phủ q10–q90 {r[h]['interval_coverage_q10_q90']:.2f}")
line(r["h1"]["model"]["balanced_accuracy"] >= 0.60, "E1a: BA h1 ≥ 0,60")
line(r["h1"]["model"]["drought_recall"] >= 0.60, "E1b: recall Hạn h1 ≥ 0,60")
line(r["h2"]["model"]["balanced_accuracy"] >= 0.60, "E1c: BA h2 ≥ 0,60")
h3 = r["h3"]
line(h3["model"]["balanced_accuracy"] > max(h3["persistence"]["balanced_accuracy"], h3["climatology"]["balanced_accuracy"]),
     "E1d: BA h3 > Persistence và Climatology")
EOF
```

**Kiểm tra chéo bằng tay (bắt lỗi mà con số không cho thấy):**

- Mở `week4_test_results.json` → `confusion` của h1: hàng Hạn (thực tế) phải có phần lớn ở cột Hạn. Nếu dồn sang cột Ẩm, nhãn đang bị đảo.
- Dự báo phát hành 01/2016, 01/2020, 02/2024 (`predict --month …`): ≥ 4/5 tỉnh ven biển phải có P(Hạn) h1–h2 cao hơn trung bình khí hậu (khoảng 0,16).
- Đối chiếu số mẫu test với bảng A4 (42 / 375 / 168 ở h1).

### 10.3. Kiểm nghiệm cảnh báo mặn

| # | Kiểm tra | Kỳ vọng |
|----|------------------------|------------------------|
| S1 | Độ phủ `salinity_risk.csv` | 13 tỉnh × mọi tháng từ 2019-01 × 3 horizon, không thiếu ô |
| S2 | Ngoài mùa khô | mọi dòng `dry = False` có `sri = 0`, `level = low` |
| S3 | Định tính 2016, 2020 (C4) | ≥ 24/30 ô mức Cao |
| S4 | Kiểm tra độc lập 2024 | báo cáo tỉ lệ ô Cao tháng 2–4/2024 (không dùng để chỉnh trọng số) |
| S5 | Có nhãn (≥ 150) | ROC-AUC leave-one-season-out ≥ 0,75; bảng chéo mức SRI × mức quan sát |
| S6 | Nhất quán UI | ngưỡng p60/p85 ở `sri_thresholds.json` khớp `website_ui/src/data/stats.json` (sai khác ≤ 0,05) |

### 10.4. Kiểm nghiệm RAG và hệ khuyến nghị

| # | Kiểm tra | Kỳ vọng |
|----|------------------------|------------------------|
| R1 | Độ phủ kho | ≥ 60 tài liệu; mỗi tỉnh ven biển có ≥ 2 tài liệu riêng hoặc tài liệu cấp vùng; đủ 6 nhóm cây/con |
| R2 | Hit@5, MRR | Hit@5 ≥ 0,80 trên 35 câu trong kho (báo cáo riêng 20 câu sau) |
| R3 | Trích dẫn | ≥ 90% câu có trích dẫn; ≥ 90% trích dẫn đúng nguồn (chấm tay) |
| R4 | Từ chối | ≥ 4/5 câu ngoài kho bị từ chối đúng |
| R5 | Luật | `pytest tests/test_recommend.py`: mỗi luật có 1 test kích hoạt + 1 test không kích hoạt, đều pass |
| R6 | Đồng nhất luật UI ↔ backend | cùng đầu vào (BT, 2020-01) → cùng danh sách tiêu đề hành động ở `mock.js` và `recommend.py` |
| R7 | Chi phí | ghi `usage` trung bình mỗi câu; `cache_read` > 0 từ câu thứ 2 nếu phần cố định đủ dài |

### 10.5. Kiểm nghiệm web và deploy

| # | Kiểm tra | Cách làm |
|----|------------------------|------------------------|
| W1 | Không còn mock | `grep -n "mock: true"` trên response của API phải rỗng; UI chạy với `VITE_API_URL` |
| W2 | 3 luồng | Xem dự báo (bấm tỉnh → 6 đồ thị có dữ liệu); xem nguy cơ mặn (chuyển chế độ, thanh trượt h1–h3); nhận khuyến nghị (chọn tỉnh, cây → thẻ có trích dẫn; chat trả lời có nguồn) |
| W3 | Bản đồ | 13 tỉnh / 6 tỉnh-thành; nhãn tên tỉnh; bản đồ phụ có Hoàng Sa, Trường Sa (Việt Nam) |
| W4 | Docker | `docker compose up -d --build` trên máy sạch → 4 dịch vụ chạy |
| W5 | HTTPS + CI | URL public mở được; badge CI xanh ở commit cuối |
| W6 | Job tháng | `logs/monthly.log` có một lần chạy thành công |

Ghi kết quả W1–W6 vào `reports/final_checklist.json` (mục 10.6).

### 10.6. Đo mức độ thành công của đồ án (scorecard)

**Phương pháp:** dùng đúng các tiêu chí và trọng số ở mục 2. Mỗi tiêu chí được chấm **từ 0 đến 1 theo kết quả đo được**, không ước lượng. Điểm tổng = Σ trọng số × điểm tiêu chí × 100.

| Tiêu chí | Trọng số | Cách chấm điểm (0–1) | Nguồn số liệu |
|------------------------|------------------------|------------------------|------------------------|
| E1 Dự báo hạn | 30% | 0,35·[BA h1 ≥ 0,6] + 0,25·[recall Hạn h1 ≥ 0,6] + 0,25·[BA h2 ≥ 0,6] + 0,15·[h3 > baseline]. Riêng E1c nếu chưa đạt nhưng BA h2 ≥ 0,55 thì được nửa điểm | `week4_test_results.json` |
| C Cảnh báo mặn | 15% | 0,3·[S1] + 0,2·[S2] + 0,5·min(1, tỉ lệ ô Cao C4 / 0,8) | `salinity_risk*.csv` |
| E4 RAG + khuyến nghị | 25% | 0,3·min(1, Hit@5 / 0,8) + 0,3·min(1, trích dẫn đúng / 0,9) + 0,2·(từ chối đúng / 5) + 0,2·[R5] | `week6_rag_eval.csv` (đã chấm tay), pytest |
| E2 Giao diện | 15% | tỉ lệ mục W1–W3 đạt | `final_checklist.json` |
| E3 Deploy | 15% | tỉ lệ mục W4–W6 đạt | `final_checklist.json` |

**`reports/final_checklist.json`** (điền tay sau khi kiểm tra 10.3–10.5):

```json
{
  "rag_correct_citation_rate": 0.0,
  "rules_tests_pass": false,
  "W1_no_mock": false, "W2_three_flows": false, "W3_map": false,
  "W4_docker": false, "W5_https_ci": false, "W6_monthly_job": false
}
```

**Code tính điểm:** file mới `src/mekong/quality/scorecard.py`:

```python
"""Tính mức độ thành công của đồ án từ các file kết quả thật.

Chạy:  python -m mekong.quality.scorecard
Đầu ra: in bảng điểm; reports/scorecard.json
"""
import json

import pandas as pd

from mekong.config import get_path, load_config

WEIGHTS = {"E1": 0.30, "C": 0.15, "E4": 0.25, "E2": 0.15, "E3": 0.15}


def score_e1(r):
    ba = lambda h: r[h]["model"]["balanced_accuracy"]
    h3 = r["h3"]
    e1c = 1.0 if ba("h2") >= 0.60 else 0.5 if ba("h2") >= 0.55 else 0.0
    return (0.35 * (ba("h1") >= 0.60) + 0.25 * (r["h1"]["model"]["drought_recall"] >= 0.60)
            + 0.25 * e1c + 0.15 * (ba("h3") > max(h3["persistence"]["balanced_accuracy"],
                                                    h3["climatology"]["balanced_accuracy"])))


def score_c(proc, n_stations):
    risk = pd.read_csv(proc / "salinity_risk.csv")
    obs = pd.read_csv(proc / "salinity_risk_observed.csv")
    months = risk[risk.run_month >= "2019-01"].run_month.nunique()
    s1 = len(risk[risk.run_month >= "2019-01"]) == n_stations * months * 3
    s2 = (risk.loc[~risk.dry, "sri"].abs() < 1e-9).all()
    sel = obs[(obs.horizon == 1) & obs.station.isin(["BT", "TV", "ST", "BL", "CM"])
              & obs.target_month.isin([f"{y}-0{m}" for y in (2016, 2020) for m in (2, 3, 4)])]
    return 0.3 * s1 + 0.2 * s2 + 0.5 * min(1, (sel.level == "high").mean() / 0.8)


def score_e4(rep, chk):
    df = pd.read_csv(rep / "week6_rag_eval.csv")
    inc, out = df[df.in_corpus == 1], df[df.in_corpus == 0]
    return (0.3 * min(1, inc.hit5.mean() / 0.8)
            + 0.3 * min(1, chk["rag_correct_citation_rate"] / 0.9)
            + 0.2 * min(1, (out.status == "no_document").sum() / 5)
            + 0.2 * chk["rules_tests_pass"])


def main():
    cfg = load_config()
    rep, proc = get_path(cfg, "reports"), get_path(cfg, "processed")
    chk = json.load(open(rep / "final_checklist.json"))
    parts = {}
    for key, fn in (("E1", lambda: score_e1(json.load(open(rep / "week4_test_results.json")))),
                    ("C", lambda: score_c(proc, len(cfg["stations"]))),
                    ("E4", lambda: score_e4(rep, chk)),
                    ("E2", lambda: sum(chk[k] for k in ("W1_no_mock", "W2_three_flows", "W3_map")) / 3),
                    ("E3", lambda: sum(chk[k] for k in ("W4_docker", "W5_https_ci", "W6_monthly_job")) / 3)):
        try:
            parts[key] = float(fn())
        except FileNotFoundError as e:          # chưa có kết quả -> 0 điểm, ghi rõ lý do
            parts[key] = 0.0
            print(f"{key}: chưa có {e.filename}")
    total = 100 * sum(WEIGHTS[k] * v for k, v in parts.items())
    for k, v in parts.items():
        print(f"{k:3s} trọng số {WEIGHTS[k]:.0%}  điểm {v:.2f}  đóng góp {100 * WEIGHTS[k] * v:5.1f}")
    print(f"TỔNG: {total:.1f} / 100")
    json.dump({"parts": parts, "weights": WEIGHTS, "total": total},
              open(rep / "scorecard.json", "w"), indent=2)


if __name__ == "__main__":
    main()
```

**Lệnh chạy:** `PYTHONPATH=src .venv/bin/python -m mekong.quality.scorecard`

**Cách đọc:**

| Điểm | Đánh giá |
|------------------------|------------------------|
| ≥ 80 | Thành công: đạt mục tiêu |
| 70–79 | Đạt phần lớn: nêu rõ tiêu chí chưa đạt và nguyên nhân |
| 60–69 | Đạt cốt lõi (thường là h1 + UI + SRI); RAG hoặc h2 chưa đạt |
| < 60 | Chưa đạt: xem lại phạm vi với giảng viên hướng dẫn |

**Theo dõi theo tuần:** chạy scorecard từ cuối Week 4 trở đi (tiêu chí chưa có kết quả tự nhận 0 điểm và được in ra), rồi ghi điểm vào báo cáo tuần. Nhờ vậy con số **70% ước tính** ở Week 3 được thay dần bằng **điểm đo thật**.

## 11. Phương pháp nghiệm thu mô hình ML: đối chiếu dự báo với dữ liệu crawl, đo thành công đến 31/12/2026

Mục 10 kiểm nghiệm trên **dữ liệu quá khứ** (test 2022-01 → 2025-09). Mục này trả lời câu hỏi khó hơn: **khi có dữ liệu mới thật sự** (crawl về sau khi mô hình đã chốt), dự báo của mô hình có đúng không, và đến thời điểm báo cáo **cuối tháng 12/2026** thì mức độ thành công được đo và chứng minh thế nào.

### 11.1. "Dự báo đúng" nghĩa là gì trong đồ án này

| Khái niệm | Định nghĩa dùng để nghiệm thu |
|------------------------|------------------------|
| **Đối tượng dự báo** | SPEI-3 của tháng t+h tại 13 trạm, và lớp tương ứng (Hạn ≤ −1 < Bình thường < 1 ≤ Ẩm) |
| **"Sự thật" (ground truth)** | SPEI-3 **tính lại từ dữ liệu ERA5 crawl về** bằng **đúng pipeline hiện tại** (`features/build.py`), với tham số SPEI **hiệu chuẩn cố định trên 1991–2020** |
| **Một cặp nghiệm thu** | (trạm, tháng phát hành t, horizon h): giá trị dự báo lúc phát hành ↔ SPEI-3 quan trắc của tháng t+h |
| **Đúng (phân loại)** | lớp dự báo `cls` (đã áp ngưỡng τ) = lớp của SPEI-3 quan trắc |
| **Đúng (hồi quy)** | sai số \|`spei_pred` − SPEI-3 quan trắc\| nhỏ hơn của Persistence và Climatology; giá trị quan trắc nằm trong khoảng q10–q90 khoảng 80% số lần |

**Vì sao so với dữ liệu crawl là hợp lệ (đọc từ code):**

1. **Thước đo không đổi theo thời gian.** `features/spei.py` fit phân phối cho từng tháng **chỉ trên giai đoạn chuẩn** (`calib = calib_start..calib_end` = 1991–2020). Crawl thêm 2026 không làm đổi tham số, nên SPEI của các tháng cũ giữ nguyên và SPEI của tháng mới đo bằng cùng "thước". Dị thường lưu lượng (`features/external.py → load_discharge`) cũng chuẩn hóa trên 1991–2020.
2. **Tháng thiếu ngày bị loại.** `features/aggregate.py` chỉ giữ tháng có `n_days == days_in_month`. Crawl ngày 10/12 thì tháng 12 (chưa đủ ngày) không sinh dòng, nên không tạo ra "hạn giả" do tổng mưa thiếu.
3. **Không nhìn trộm tương lai.** Đặc trưng tháng t chỉ dùng dữ liệu ≤ t (test `test_lags_look_back_labels_look_forward`). Dự báo tháng t dựng lại từ dữ liệu crawl sau này vẫn chỉ dùng thông tin ≤ t.
4. **Dữ liệu ERA5 cũ không bị tải lại.** `ingestion/open_meteo.py` bỏ qua khối đã đủ (`is_complete`). Thêm năm 2026 chỉ tạo khối mới `*_daily_era5_2026_2026.csv`; 91 file cũ giữ nguyên SHA-256.

**Giới hạn phải nêu trong báo cáo:**

- "Sự thật" là **tái phân tích ERA5 (ô lưới 0,25°)**, không phải trạm đo mặt đất. Đánh giá này cho biết mô hình dự báo đúng **SPEI kiểu ERA5**. Muốn kiểm chứng độc lập, xem bước tùy chọn ở 11.4.
- 2–3 tháng gần nhất của ERA5 là bản sơ bộ (**ERA5T**), có thể được hiệu chỉnh nhẹ sau đó. Kết quả của tháng 9–11/2026 nên được kiểm tra lại vào tháng 2/2027.
- ONI, DMI, lưu lượng GloFAS được tải lại toàn bộ và có thể được hiệu chỉnh về sau. Vì vậy dự báo dựng lại cho tháng đã qua là **"giả tiền cứu" (pseudo-prospective)**: gần với điều kiện vận hành thật nhưng không giống 100%.

### 11.2. Ba tầng nghiệm thu

| Tầng | Dữ liệu | Mô hình có từng thấy dữ liệu này? | Số mẫu (ước tính) | Vai trò |
|--------|------------------------|------------------------|------------------------|------------------------|
| **T1. Hindcast** (mục 10.2) | test 2022-01 → 2025-09 | Không (chỉ chạm **một lần**) | 585 dòng / 45 tháng phát hành | **Chỉ số nghiệm thu chính**, đủ mẫu thống kê |
| **T2. Holdout ngoài thời gian** (out-of-time, pseudo-prospective) | tháng phát hành **2025-10 → 2026-10**, đối chiếu với dữ liệu crawl đến **2026-11** | Không: dữ liệu **đã tồn tại nhưng chưa được tải về** lúc chốt mô hình. Chỉ T3 mới là dự báo tiến thật | h1: 13 tháng × 13 trạm = 169; h2: 156; h3: 143 | **Xác nhận** mô hình không suy giảm trên dữ liệu mới |
| **T3. Dự báo thật** (live) | dự báo phát hành **2026-10** và **2026-11**, lưu kèm dấu thời gian và mã băm mô hình **trước khi** có quan trắc | Không | Đến 31/12/2026 chỉ kiểm chứng được h1 của tháng phát hành 2026-10 (13 cặp) | **Minh chứng vận hành**: hệ thống chạy được trong thực tế; không dùng để kết luận thống kê |

Sự thật quan trọng nhất là: **13 trạm cùng tháng tương quan rất mạnh**, nên T2 thực chất chỉ có khoảng **11–13 "mẫu độc lập" (tháng)**. Mùa khô 2025–2026 có thể không có đợt hạn nào. Vì vậy T2 **không** dùng để chứng minh KPI E1 (đó là việc của T1), mà để trả lời: *"kết quả trên dữ liệu mới có nằm trong khoảng tin cậy của T1 không?"*

### 11.3. Bước 1: Đóng băng mô hình (ngay sau B4, khoảng 08/11/2026)

- **Mục tiêu:** chứng minh mô hình dùng để nghiệm thu đã được chốt **trước** khi có dữ liệu 2026.
- **Lệnh:**

```bash
cd /Users/maiphutan/mekong_drought_forecast_RAG
shasum -a 256 models/drought_*_h*.joblib models/metadata_h*.json > models/FROZEN.sha256
cp config.yaml models/config_frozen.yaml
git add -f models/FROZEN.sha256 models/metadata_h*.json models/config_frozen.yaml reports/week4_test_results.json reports/TEST_RUN.lock
git commit -m "Đóng băng mô hình v1 để nghiệm thu"
git tag -a model-v1 -m "Mô hình chốt ngày $(date +%F), trước khi crawl dữ liệu 2026"
```

- **Kiểm tra:** `shasum -a 256 -c models/FROZEN.sha256` báo `OK` cho mọi file. Lệnh này được chạy lại **trước mỗi lần** sinh dự báo nghiệm thu (code ở 11.6 tự kiểm tra).
- **Quy tắc:** từ thời điểm này **không huấn luyện lại, không đổi τ, không đổi config `forecasting`**. Nếu buộc phải đổi, đó là mô hình v2 và phải đóng băng lại; T2 chỉ được tính trên dữ liệu đến sau thời điểm đóng băng v2.

### 11.4. Bước 2: Giữ nguyên tập test khi thêm dữ liệu mới

- **Vấn đề (đọc từ code):** `features/build.py → assign_split` gán **mọi năm > `val_end`** vào `test`. Khi dữ liệu kéo dài tới 2026, các tháng 2025-10 → 2026-08 sẽ có nhãn và **tự động lọt vào test**. `preprocess` sẽ xuất ra tập test khác với tập đã đánh giá một lần, và phần nghiệm thu tiến bị trộn vào hindcast.
- **Cách chặn (không sửa module `features`):** thêm mốc cuối của test vào config và lọc trong `forecasting/preprocess.py`.

```yaml
# config.yaml, trong mục forecasting:
  test_end: "2025-09-01"        # tháng phát hành cuối cùng của tập test (T1); sau mốc này là nghiệm thu tiến (T2)
```

```python
# forecasting/preprocess.py, trong load_ml():
def load_ml(cfg):
    df = pd.read_csv(get_path(cfg, "processed") / "dataset_monthly_ml.csv", parse_dates=["date"])
    return df[df["date"] <= pd.Timestamp(cfg["forecasting"]["test_end"])].reset_index(drop=True)
```

```python
# tests/test_preprocess.py: tập test phải giữ nguyên dù dữ liệu kéo dài thêm
def test_test_set_frozen(df):
    test = df[df["split"] == "test"]
    assert len(test) == 585 and test["date"].max() == pd.Timestamp("2025-09-01")
```

- **Làm bước này trước khi crawl dữ liệu 2026**, rồi chạy `make preprocess && make test`. `model_input_h*.csv` phải có SHA-256 **trùng** với bản trước khi crawl.

### 11.5. Bước 3: Crawl dữ liệu mới và kiểm chứng chính dữ liệu "sự thật"

- **Thời điểm:** `effective_end = min(31/12/end, hôm nay − 7 ngày)`. Để có **đủ tháng 11/2026**, chạy **từ ngày 08/12/2026** trở đi. (Lần crawl ngày 10/11/2026 cho đủ tháng 10, dùng cho T3.)
- **Lệnh:**

```bash
# 1) lưu bản cũ để so sánh (ONI, DMI, lưu lượng bị tải lại toàn bộ)
mkdir -p data/_snapshot_2025
cp data/external/{oni.ascii.txt,dmi.had.long.data,discharge_daily.csv} data/_snapshot_2025/
cp data/processed/dataset_monthly_full.csv data/_snapshot_2025/
cp data/MANIFEST.sha256 data/_snapshot_2025/

# 2) mở rộng thời gian: sửa config.yaml -> period.end: 2026
# 3) tải và dựng lại
make fetch          # chỉ tải khối mới *_daily_era5_2026_2026.csv; 91 khối cũ "bỏ qua (đã đủ)"
make external
make check-raw      # kỳ vọng: 0 [MẤT]; [MỚI] 13 file 2026; [ĐỔI] chỉ ở 3 file external
make validate       # 0 ERROR
make build
```

- **Kiểm chứng dữ liệu (tầng 0, trước khi chấm mô hình):**

| # | Kiểm tra | Kỳ vọng | Nếu không đạt |
|----|------------------------|------------------------|------------------------|
| G1 | `check-raw`: 91 file ERA5 cũ không đổi | 0 [ĐỔI] trong `data/raw/` | Dừng lại: dữ liệu lịch sử bị thay, mọi so sánh mất giá trị |
| G2 | SPEI các tháng cũ không đổi | `spei1/3/6/12` tháng ≤ 2025-12: sai khác = 0 | Kiểm tra lại `calib_start`/`calib_end` |
| G3 | Dữ liệu ngoài bị hiệu chỉnh bao nhiêu | ONI: \|Δ\| ≤ 0,1; dị thường lưu lượng: \|Δ\| ≤ 0,3 trên phần chồng lấn | Ghi vào báo cáo: dự báo dựng lại khác dự báo thời gian thực ở mức này |
| G4 | Đủ tháng mới | 13 trạm × 2026-01 → 2026-11, không có tháng 12/2026 | Chạy lại sau ngày 08/12 |
| G5 | Hợp lý vật lý | Lượng mưa tháng 2026 nằm trong [min, max] lịch sử cùng tháng × 1,5 | Xem `validation_report.csv` |

```bash
PYTHONPATH=src .venv/bin/python - <<'EOF'
import numpy as np, pandas as pd
old = pd.read_csv("data/_snapshot_2025/dataset_monthly_full.csv", parse_dates=["date"]).set_index(["station", "date"])
new = pd.read_csv("data/processed/dataset_monthly_full.csv", parse_dates=["date"]).set_index(["station", "date"])
common = old.index.intersection(new.index)
for cols, label in ((["spei1", "spei3", "spei6", "spei12", "precip_sum", "et0_sum"], "G2 ERA5/SPEI"),
                    (["oni_lag2", "dmi_lag1", "q_TC_anom"], "G3 dữ liệu ngoài")):
    d = (new.loc[common, cols] - old.loc[common, cols]).abs().max()
    print(label, d.round(4).to_dict())
recent = new.reset_index()
recent = recent[recent.date >= "2026-01-01"]
print("G4 tháng mới:", recent.date.min().date(), "→", recent.date.max().date(),
      "| số trạm/tháng:", recent.groupby("date").size().unique())
EOF
make freeze-raw     # chỉ sau khi G1–G5 đạt: ghi manifest mới cho dữ liệu đến 2026-11
```

- **Kiểm chứng độc lập (tùy chọn, nên làm nếu kịp):** tải lượng mưa tháng **CHIRPS** cho 13 điểm, 2026-01 → 2026-11, rồi so với ERA5. Tương quan ≥ 0,7 và cùng dấu dị thường ở ≥ 70% tháng thì "sự thật ERA5" đáng tin cho năm 2026. Nếu thấp hơn, ghi rõ giới hạn.

### 11.6. Bước 4: Sinh dự báo nghiệm thu và chấm điểm

- **Phương pháp:**
  1. Kiểm tra mã băm mô hình khớp `FROZEN.sha256`.
  2. Với mỗi tháng phát hành t từ 2025-10 đến 2026-10: nếu **đã có** file dự báo thật (T3, phát hành đúng thời điểm) thì **dùng nguyên file đó**; nếu chưa có thì dựng lại bằng mô hình đóng băng (T2).
  3. Ghép với SPEI-3 quan trắc của tháng t+h (chỉ lấy cặp đã có quan trắc, tức t+h ≤ 2026-11).
  4. Tính chỉ số cho từng horizon, kèm 3 mốc so sánh: **Persistence**, **Climatology** (TB và xác suất hạn theo (trạm, tháng) trên train), và **khoảng tin cậy hindcast T1**.
  5. **Ngưỡng đủ mẫu:** lớp có < 10 mẫu quan trắc thì **không** tính recall của lớp đó và ghi "không đủ mẫu". BA chỉ tính khi ≥ 2 lớp đủ mẫu.
- **Code:** file mới `src/mekong/forecasting/verify_forward.py`:

```python
"""Nghiệm thu tiến: so dự báo của mô hình ĐÃ ĐÓNG BĂNG với SPEI-3 tính từ dữ liệu crawl mới.

Chạy:  python -m mekong.forecasting.verify_forward --issue-from 2025-10 --issue-to 2026-10
Đầu ra:
  data/processed/forward/forecast_<YYYY-MM>.csv  dự báo (giữ nguyên file live nếu đã có)
  reports/forward_pairs.csv                       từng cặp dự báo ↔ quan trắc
  reports/forward_verification.json               chỉ số + kết luận F1–F6
"""
import argparse
import json
import logging
import sys

import numpy as np
import pandas as pd
from sklearn.metrics import brier_score_loss, recall_score

from mekong.config import ROOT, get_path, load_config, setup_logging
from mekong.forecasting.evaluate import bootstrap_ci, regression_metrics
from mekong.forecasting.predict import forecast_month
from mekong.forecasting.preprocess import to_class
from mekong.quality.freeze import file_sha256, read_manifest

log = logging.getLogger("forecasting.verify_forward")
MIN_PER_CLASS = 10


def check_frozen(cfg):
    man = get_path(cfg, "models") / "FROZEN.sha256"
    if not man.exists():
        sys.exit("Chưa đóng băng mô hình: thiếu models/FROZEN.sha256 (mục 11.3)")
    bad = [p for p, d in read_manifest(man).items() if file_sha256(ROOT / p) != d]
    if bad:
        sys.exit(f"Mô hình đã bị thay đổi sau khi đóng băng: {bad}")


def month_range(a, b):
    return pd.period_range(a, b, freq="M").strftime("%Y-%m").tolist()


def build_pairs(cfg, months):
    proc = get_path(cfg, "processed")
    full = pd.read_csv(proc / "dataset_monthly_full.csv", parse_dates=["date"])
    full["ym"] = full["date"].dt.strftime("%Y-%m")
    spei = full.set_index(["station", "ym"])["spei3"]
    train = full[full["split"] == "train"]
    clim = train.groupby([train["station"], train["date"].dt.month])["spei3"]
    clim_mean, clim_pdry = clim.mean(), clim.apply(lambda s: (s <= -1).mean())

    fwd = proc / "forward"
    fwd.mkdir(exist_ok=True)
    frames = []
    for m in months:
        path = fwd / f"forecast_{m}.csv"
        if not path.exists():                  # dựng lại bằng mô hình đóng băng (T2)
            forecast_month(cfg, m).to_csv(path, index=False)
        # live (T3) = file được phát hành đúng hạn, có kèm .sha256 đã commit (mục 11.7)
        kind = "live" if (fwd / f"forecast_{m}.sha256").exists() else "reforecast"
        frames.append(pd.read_csv(path).assign(kind=kind))
    fc = pd.concat(frames, ignore_index=True)
    key_t = pd.MultiIndex.from_arrays([fc["station"], fc["target_month"]])
    key_r = pd.MultiIndex.from_arrays([fc["station"], fc["run_month"]])
    key_c = pd.MultiIndex.from_arrays([fc["station"], pd.to_datetime(fc["target_month"]).dt.month])
    fc["observed"] = spei.reindex(key_t).to_numpy()
    fc["persistence"] = spei.reindex(key_r).to_numpy()
    fc["clim_mean"] = clim_mean.reindex(key_c).to_numpy()
    fc["clim_pdry"] = clim_pdry.reindex(key_c).to_numpy()
    return fc.dropna(subset=["observed"]).reset_index(drop=True)


def score_horizon(d, thr):
    y, pred = to_class(d["observed"], thr), d["cls"].to_numpy()
    counts = np.bincount(y, minlength=3)
    ok = counts >= MIN_PER_CLASS
    acc = bootstrap_ci(y, pred, d["target_month"], lambda a, b: float((a == b).mean()))
    rec = recall_score(y, pred, labels=[0, 1, 2], average=None, zero_division=np.nan)
    b_model = brier_score_loss(y == 0, d["p_drought"])
    b_clim = brier_score_loss(y == 0, d["clim_pdry"])
    reg = regression_metrics(d["observed"], d["spei_pred"], y_persist=d["persistence"])
    rmse_clim = float(np.sqrt(np.mean((d["observed"] - d["clim_mean"]) ** 2)))
    return {
        "n_pairs": int(len(d)), "n_months": int(d["target_month"].nunique()),
        "n_live": int((d["kind"] == "live").sum()),
        "observed_counts_dry_normal_wet": counts.tolist(),
        "accuracy": acc,                                   # (giá trị, cận dưới, cận trên)
        "recall_per_class": [float(r) if k else None for r, k in zip(rec, ok)],
        "balanced_accuracy": float(np.nanmean(rec[ok])) if ok.sum() >= 2 else None,
        "regression": reg, "rmse_climatology": rmse_clim,
        "skill_vs_climatology": 1 - reg["rmse"] / rmse_clim,
        "coverage_q10_q90": float(((d["observed"] >= d["q10"]) & (d["observed"] <= d["q90"])).mean()),
        "brier": float(b_model), "brier_climatology": float(b_clim),
        "brier_skill": float(1 - b_model / b_clim) if b_clim > 0 else None,
    }


def verdicts(res, hind):
    """F1–F5: 'đạt' / 'không đạt' / 'N/A' (không đủ mẫu)."""
    def v(cond):
        return "N/A" if cond is None else ("đạt" if cond else "không đạt")
    h1, h2 = res.get("h1", {}), res.get("h2", {})
    ba_low = {h: hind[h]["model_ci95"]["balanced_accuracy"][1] for h in ("h1", "h2")}
    out = {
        "F1 skill RMSE so với Persistence > 0 (h1 và h2)":
            v(h1 and h2 and h1["regression"]["skill_vs_persistence"] > 0
              and h2["regression"]["skill_vs_persistence"] > 0),
        "F2 Brier skill so với Climatology > 0 (h1)":
            v(None if not h1 or h1["brier_skill"] is None else h1["brier_skill"] > 0),
        "F3 BA tiến ≥ cận dưới CI 95% của hindcast (h1, h2)":
            v(None if not h1 or not h2 or h1["balanced_accuracy"] is None or h2["balanced_accuracy"] is None
              else h1["balanced_accuracy"] >= ba_low["h1"] and h2["balanced_accuracy"] >= ba_low["h2"]),
        "F4 độ phủ q10–q90 trong [0,65; 0,95] (h1)":
            v(None if not h1 else 0.65 <= h1["coverage_q10_q90"] <= 0.95),
        "F5 recall Hạn ≥ 0,60 (h1, khi có ≥ 10 tháng-trạm hạn)":
            v(None if not h1 or h1["recall_per_class"][0] is None else h1["recall_per_class"][0] >= 0.60),
    }
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--issue-from", default="2025-10")
    ap.add_argument("--issue-to", required=True)
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    setup_logging("verify_forward", cfg)
    check_frozen(cfg)

    pairs = build_pairs(cfg, month_range(args.issue_from, args.issue_to))
    rep = get_path(cfg, "reports")
    pairs.round(4).to_csv(rep / "forward_pairs.csv", index=False)
    thr = cfg["forecasting"]["class_thresholds"]
    res = {f"h{h}": score_horizon(d, thr) for h, d in pairs.groupby("horizon")}
    hind = json.load(open(rep / "week4_test_results.json"))
    out = {"issue_months": [args.issue_from, args.issue_to],
           "observed_until": pairs["target_month"].max(), "horizons": res,
           "hindcast_reference": {h: {"balanced_accuracy": hind[h]["model"]["balanced_accuracy"],
                                      "ci95": hind[h]["model_ci95"]["balanced_accuracy"]} for h in hind},
           "verdicts": verdicts(res, hind)}
    (rep / "forward_verification.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2, default=float), encoding="utf-8")
    for h, r in res.items():
        a = r["accuracy"]
        print(f"{h}: {r['n_pairs']} cặp / {r['n_months']} tháng | quan trắc Hạn/BT/Ẩm {r['observed_counts_dry_normal_wet']}"
              f" | đúng lớp {a[0]:.0%} [{a[1]:.0%}–{a[2]:.0%}] | BA {r['balanced_accuracy']}"
              f" | skill/persist {r['regression']['skill_vs_persistence']:.2f} | phủ q10–q90 {r['coverage_q10_q90']:.0%}")
    for k, val in out["verdicts"].items():
        print(f"[{val}] {k}")


if __name__ == "__main__":
    main()
```

- **Lệnh chạy (từ 08/12/2026, sau 11.5):**

```bash
shasum -a 256 -c models/FROZEN.sha256
PYTHONPATH=src .venv/bin/python -m mekong.forecasting.verify_forward --issue-from 2025-10 --issue-to 2026-10
python -m json.tool reports/forward_verification.json | less
```

- **Tiêu chí nghiệm thu tiến (F1–F6):**

| # | Tiêu chí | Ý nghĩa |
|----|------------------------|------------------------|
| F1 | Skill RMSE so với Persistence > 0 ở h1 và h2 | Mô hình tốt hơn cách đơn giản nhất "tháng sau giống tháng này" |
| F2 | Brier skill so với Climatology > 0 ở h1 | Xác suất hạn hiển thị trên bản đồ có giá trị hơn tần suất khí hậu |
| F3 | BA tiến ≥ cận dưới CI 95% của hindcast (h1, h2) | Không có dấu hiệu suy giảm trên dữ liệu mới |
| F4 | Độ phủ q10–q90 trong [0,65; 0,95] | Khoảng bất định không quá hẹp (tự tin quá mức) hay quá rộng (vô dụng) |
| F5 | Recall Hạn ≥ 0,60 ở h1 (chỉ khi có ≥ 10 tháng-trạm hạn) | Bắt được hạn thật nếu năm 2026 có hạn |
| F6 | Dự báo live 2026-10, 2026-11 phát hành đúng hạn, có dấu thời gian và mã băm; h1 của 2026-10 đã được đối chiếu | Chứng minh hệ thống vận hành được |

**Quy tắc đọc kết quả:** tiêu chí "N/A" **không tính** vào mẫu số. **Nghiệm thu tiến đạt** khi ≥ 75% tiêu chí đánh giá được đều đạt, và F1 bắt buộc phải đạt. Nếu F3 không đạt (mô hình suy giảm), báo cáo phải phân tích nguyên nhân: dịch chuyển khí hậu (năm 2026 ẩm/khô bất thường), dữ liệu ngoài bị hiệu chỉnh (G3), hoặc mô hình quá khớp.

**Kiểm tra theo sự kiện (đọc bằng mắt, bổ sung cho con số):** với mỗi tháng của mùa khô 2025–2026 (12/2025 → 5/2026), lập bảng 13 trạm × [SPEI-3 quan trắc, `spei_pred` h1, P(Hạn) h1, lớp dự báo]. Nếu tháng nào có ≥ 4 trạm hạn thật, xem mô hình có cảnh báo trước 1–2 tháng hay không. Bảng này đưa nguyên văn vào báo cáo.

### 11.7. Bước 5: Dự báo live (T3) và cách lưu bằng chứng

- **Mục tiêu:** có ít nhất một dự báo được **phát hành trước khi** có quan trắc, để chứng minh không có "dự báo sau sự kiện".

```bash
# ngày 10/11/2026: crawl đến hết tháng 10 rồi phát hành tháng 2026-10
make data
PYTHONPATH=src .venv/bin/python -m mekong.forecasting.predict --month 2026-10
mkdir -p data/processed/forward
cp data/processed/forecast_2026-10.csv data/processed/forward/
shasum -a 256 data/processed/forward/forecast_2026-10.csv models/FROZEN.sha256 > data/processed/forward/forecast_2026-10.sha256
git add -f data/processed/forward/forecast_2026-10.*
git commit -m "Dự báo live phát hành 2026-10 (mô hình model-v1)"
git push            # thời điểm commit trên GitHub là dấu thời gian độc lập
# lặp lại ngày 08–10/12/2026 cho tháng 2026-11
```

- **Kiểm tra:** `verify_forward` đọc file live có sẵn thay vì dựng lại (cột `kind = live`). Ngày commit của file live phải **sớm hơn** ngày crawl tháng đích.

### 11.8. Nghiệm thu cảnh báo mặn và khuyến nghị trên dữ liệu mới

| Phần | Cách đối chiếu | Tiêu chí |
|------------------------|------------------------|------------------------|
| SRI dự báo | So `salinity_risk.csv` (dùng SPEI-3 dự báo) với SRI tính bằng SPEI-3 **quan trắc** (`--observed`) cho mùa khô 12/2025 → 5/2026 | Mức trùng khớp ≥ 70% số ô tỉnh × tháng; sai lệch chủ yếu chỉ lệch 1 bậc |
| Nhãn mặn mùa khô 2025–2026 | Thu bản tin SIWRR và Sở NN&MT của chính mùa này làm **nhãn kiểm tra tiến** (không dùng để chỉnh trọng số) | Bảng chéo mức SRI × mức quan sát; tỉ lệ ô "Cao" quan sát được SRI xếp Cao hoặc TB ≥ 70% |
| Khuyến nghị | Với tháng phát hành 2026-01 và 2026-02, so danh sách hành động của bộ luật với khuyến cáo chính thức đã ban hành cùng thời điểm (công văn Bộ / Sở) | ≥ 70% hành động ưu tiên 1 có khuyến cáo chính thức tương ứng; chấm tay, đưa bảng vào báo cáo |
| RAG | Bộ 40 câu hỏi (D6) chạy lại trên kho đã cập nhật tài liệu mùa 2025–2026 | Giữ ngưỡng E4 |

### 11.9. Đo mức độ thành công tại thời điểm báo cáo (cuối 12/2026)

**Hai con số, hai vai trò:**

1. **Điểm nghiệm thu chính:** scorecard ở mục 10.6 (0–100), tính trên hindcast T1 + kết quả mặn, RAG, web, deploy. Đây là con số trả lời "đồ án đạt bao nhiêu % mục tiêu".
2. **Trạng thái xác nhận tiến:** kết quả F1–F6 (mục 11.6). Đây là con số trả lời "kết quả có còn đúng trên dữ liệu thật mới crawl về không".

**Quy tắc kết luận cuối:**

| Điểm scorecard | Xác nhận tiến | Kết luận ghi trong báo cáo |
|------------------------|------------------------|------------------------|
| ≥ 80 | Đạt | **Thành công**: đạt mục tiêu và được xác nhận trên dữ liệu 2026 |
| ≥ 80 | Không đạt | Đạt trên dữ liệu lịch sử nhưng **suy giảm** trên dữ liệu mới. Trừ 10 điểm E1 khi quy đổi và nêu phân tích nguyên nhân |
| 70–79 | Đạt | Đạt phần lớn; mô hình ổn định trên dữ liệu mới |
| 70–79 | Không đạt | Đạt phần lớn; cần huấn luyện lại (v2) sau khi phân tích |
| < 70 | bất kỳ | Chưa đạt mục tiêu; báo cáo trung thực các phần đã làm được |

**Ví dụ điền** (đây là **mẫu**, không phải kết quả):

| Hạng mục | Số liệu | Nguồn |
|------------------------|------------------------|------------------------|
| Ngày đóng băng mô hình | 08/11/2026 (tag `model-v1`) | `git show model-v1` |
| Dữ liệu quan trắc đến | 2026-11 | `forward_verification.json → observed_until` |
| Hindcast h1: BA [CI 95%] / recall Hạn | 0,… [0,… – 0,…] / 0,… | `week4_test_results.json` |
| Tiến h1: đúng lớp [CI 95%] | …% [… – …%] trên … cặp / … tháng | `forward_verification.json` |
| Tiến: F1 / F2 / F3 / F4 / F5 / F6 | đạt / đạt / N/A / đạt / N/A / đạt | `forward_verification.json`, git log |
| Scorecard | … / 100 | `reports/scorecard.json` |
| **Kết luận** | … | quy tắc ở bảng trên |

**Vì sao không dùng một con số "% dự báo đúng" duy nhất:** ở dữ liệu này, lớp Bình thường chiếm khoảng 66%. Một mô hình luôn đoán "Bình thường" đã có tỉ lệ đúng khoảng 66% mà không bắt được tháng hạn nào. Vì vậy báo cáo luôn trình bày **cùng lúc**: tỉ lệ đúng lớp (dễ hiểu, cho người đọc phổ thông), balanced accuracy và recall lớp Hạn (công bằng giữa các lớp), skill so với Persistence/Climatology (có hơn cách đơn giản không), cùng khoảng tin cậy.

### 11.10. Lịch nghiệm thu đến 31/12/2026

| Ngày | Việc | Bằng chứng tạo ra |
|--------|------------------------|------------------------|
| ≤ 08/11 | B4 đánh giá test một lần → **đóng băng** mô hình (11.3) → chặn tập test (11.4) | `TEST_RUN.lock`, `FROZEN.sha256`, tag `model-v1` |
| 10/11 | **Trước khi crawl:** chụp `data/_snapshot_2025` (11.5, bước 1) và sửa `period.end: 2026`. Crawl đến 2026-10 → kiểm G1–G3 → `make freeze-raw` (manifest v2) → **dự báo live 2026-10** (11.7) | `_snapshot_2025/`, `MANIFEST.sha256` v2, commit `forecast_2026-10.csv` + sha256 |
| 08–10/12 | Crawl đến 2026-11 (11.5 từ bước 3, G1–G5, so với snapshot đã chụp ngày 10/11) → **dự báo live 2026-11** → chạy `verify_forward` (11.6) | `forward_verification.json`, `forward_pairs.csv` |
| 10–20/12 | Nghiệm thu mặn và khuyến nghị (11.8); chạy RAG eval lần cuối | bảng chéo SRI, `week6_rag_eval.csv` |
| 20–28/12 | Chạy scorecard (10.6) → điền bảng 11.9 → viết báo cáo cuối | `scorecard.json`, báo cáo |
| 2/2027 (tùy chọn) | Crawl lại, kiểm tra ERA5T đã được hiệu chỉnh; chạy lại `verify_forward` | ghi chú phụ lục |

\newpage

# Phụ lục A. Đối chiếu nhận định của roadmap với code

| Nhận định trong roadmap | Kết quả kiểm tra | Ghi chú |
|------------------------|------------------------|------------------------|
| SPEI fit chỉ trên giai đoạn chuẩn 1991–2020 (11.1) | **Đúng** | `spei()` nhận mask `calib` và fit theo từng tháng |
| Tháng thiếu ngày bị loại (11.1) | **Đúng** | `monthly_station` giữ tháng có `n_days == days_in_month` |
| ONI dùng trễ ≥ 2 vì là trung bình t−1..t+1 | **Đúng** | `add_features` tạo `oni_lag2/3`, `dmi_lag1` |
| Mọi năm > `val_end` vào test (11.4) | **Đúng** | `assign_split` dùng `np.where(y <= val_end, …, "test")` |
| 91 file ERA5 không bị tải lại | **Đúng một phần** | 91 file `*_daily_*` trong manifest; còn 104 file `*_soil_*` ngoài manifest |
| `make check-raw` kiểm 94 file | **Đúng** | 91 file daily + 3 file ngoài |
| Dataset full 5.460 dòng | **Đúng** | 13 trạm × 420 tháng (1991–2025) |
| Job tháng cập nhật dữ liệu mới | **Sai** | `period.end: 2025` chặn mọi tháng của 2026. Ngày 27/10 đã thêm hỗ trợ `end: auto` |
| Dữ liệu T2 chưa tồn tại lúc chốt mô hình | **Sai**, đã sửa câu chữ 27/10 | 2025-10 → 2026-09 đã có trước 08/11/2026 |
| UI gộp SRI bằng trung bình | **Đúng** | `aggregate.js` dùng `mean(...)` |
| Luật UI và backend giống nhau | **Đúng** về điều kiện và tiêu đề | Khác phần "why" của luật tôm |
| `scikit-learn` hỗ trợ `FrozenEstimator` | **Đúng** | Bản khóa 1.9.1 (cần ≥ 1.6) |
| Tham số Claude API ở D4 | **Đúng** | Citations, `effort`, `fallbacks="default"` với beta `2026-07-01`, bỏ `temperature` |
| Cache có tác dụng với `system` ngắn (R7) | **Khả năng cao không đạt** | Phần cố định dưới ngưỡng tối thiểu của model |
| Tài liệu được version bằng git | **Sai**, đã sửa 27/10 | `.gitignore` từng chặn `*.md`, `*.pdf` |
