# Tài liệu và tiến độ

## Bản đồ thư mục

| Thư mục | Nội dung | Đọc khi |
|---|---|---|
| `roadmap/` | `FLOW_DU_AN.md` (yêu cầu gốc), `ROADMAP_TONGTHE`, `ROADMAP_WEEK3.pdf` | Cần biết làm gì và vì sao |
| `sprints/` | Kế hoạch có code cho Sprint 1–4 (`.md` và `.pdf`) | Bắt tay làm một sprint |
| `progress/` | Việc đã làm: `WEEK1_STEP.md`, `WEEK2_STEP.md`, `report_29.md` | Tra lại kết quả đã đo |
| `docs/` (gốc) | `PREREGISTRATION.md`, `sprintN_report.md` do các sprint tạo ra | Code Sprint 2 kiểm tra đúng đường dẫn `docs/PREREGISTRATION.md`, không chuyển file này |

Tên file được giữ nguyên khi sắp xếp thư mục, nên các tham chiếu bằng tên giữa tài liệu vẫn đúng. Một số đường dẫn cũ `docs/ROADMAP_WEEK3.md`, `ROADMAP_6_TUAN.md` là tham chiếu lịch sử: các file `.md` đó không còn trong repo.

## Tiến độ (cập nhật 02/11/2026, đối chiếu với code trong repo)

| Giai đoạn | Thời gian | Trạng thái | Bằng chứng |
|---|---|---|---|
| Tuần 1: pipeline dữ liệu | đến 22/10 | Xong | `progress/WEEK1_STEP.md` |
| Tuần 2: đủ 13 trạm, dataset tháng | 22/10 | Xong | `progress/WEEK2_STEP.md`, `data/processed/` |
| Giao diện bản xem trước | đến 27/10 | Xong, dữ liệu dự báo còn mock | `website_ui/` |
| Rà soát code và đo BA | 29/10 | Xong, sửa lỗi chưa commit | `progress/report_29.md` |
| Sprint 1: dữ liệu sạch, tiền xử lý, baseline | 27/10 – 02/11 | Đang làm | Xem bảng dưới |
| Sprint 2: mô hình, mặn | 03/11 – 09/11 | Chưa bắt đầu | `sprints/SPRINT2_MODEL_SALINITY.md` |
| Sprint 3: RAG, API | 10/11 – 16/11 | Chưa bắt đầu | `sprints/SPRINT3_RAG_API.md` |
| Sprint 4: UI, deploy | 17/11 – 23/11 | Chưa bắt đầu | `sprints/SPRINT4_UI_DEPLOY.md` |

### Chi tiết Sprint 1

| Bước | Việc | Trạng thái |
|---|---|---|
| 1.1 | Một lockfile web | Xong |
| 1.1 | Chuyển 104 file `*_soil_era5_*` khỏi `data/raw` | Chưa làm |
| 1.1 | Commit các sửa lỗi 27–29/10 | Chưa làm |
| 1.2 | Snapshot, chặn tập test (`test_end`), kéo dữ liệu tới 2026-09 | Chưa làm |
| 1.3 | Kiểm nghiệm dataset K1–K13 (`quality/dataset_checks.py`) | Chưa làm |
| 1.4 | Tiền xử lý (`forecasting/preprocess.py`, `transformers.py`) | Chưa làm |
| 1.5 | Baseline và đánh giá (`forecasting/baseline.py`, `evaluate.py`) | Chưa làm |
| 1.6 | `PREREGISTRATION.md`, tag `prereg-v1` | Chưa làm |
| 1.7 | Thu tài liệu RAG và nhãn mặn | Chưa làm (0 tài liệu, 0 nhãn) |
