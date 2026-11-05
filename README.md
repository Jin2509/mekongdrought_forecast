# Mekong Drought Forecast + RAG

Dự báo hạn hán bằng SPEI, cảnh báo nguy cơ mặn và hệ khuyến nghị RAG cho 13 tỉnh ĐBSCL (địa giới cũ).

Tiến độ và bản đồ tài liệu: [docs/README.md](docs/README.md).

## Cấu trúc

```
config.yaml              # trạm, biến API, giai đoạn, tham số features, đường dẫn
Makefile                 # các bước pipeline
pyproject.toml, requirements*.txt, .env.example
src/mekong/
  config.py              # load_config, đường dẫn theo gốc dự án, logging
  ingestion/             # open_meteo.py (ERA5), external.py (ONI, DMI, GloFAS), http.py
  quality/               # validate.py (kiểm tra data/interim), freeze.py (khóa dữ liệu thô)
  features/              # aggregate.py, spei.py, external.py, build.py
  forecasting/ salinity/ rag/ storage/ services/ api/   # khung cho Sprint 1–4
tests/
data/
  raw/ external/         # dữ liệu gốc, khóa bằng data/MANIFEST.sha256
  interim/ processed/    # dữ liệu dựng lại được bằng make
  knowledge/             # kho tài liệu cho RAG
models/  notebooks/      # chưa có nội dung
reports/ (figures/)      # kết quả chạy
logs/
docs/                    # kế hoạch, sprint, nhật ký tiến độ
website_ui/              # giao diện Next.js (xem website_ui/README.md)
```

## Chạy

```bash
source .venv/bin/activate
make fetch      # tải ERA5 theo ngày (chạy lại được, bỏ qua khối đã đủ)
make external   # ONI, DMI, lưu lượng Mekong
make validate   # phải hết ERROR
make build      # data/processed/dataset_monthly_{full,ml}.csv + reports/spei_sanity.csv
make test
make check-raw  # dữ liệu thô không bị sửa
```

Hoặc trực tiếp: `PYTHONPATH=src python -m mekong.features.build --stations LA TG BT`.
