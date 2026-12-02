"""In bảng số liệu cuối cùng của mô hình v1 để trình bày. Chỉ đọc, không huấn luyện, không chấm lại.

Chạy:  python -m mekong.forecasting.summary
Đầu vào: models/v1 (kiểm tra mã băm), reports/TEST_RUN.lock, reports/test_results.json,
         reports/forward/forward_results.json (nếu đã chạy mekong.forecasting.forward)
"""
import json

from mekong.config import get_path, load_config
from mekong.forecasting import frozen

ROWS = [("ba", "Balanced accuracy"), ("accuracy", "Accuracy"), ("pod", "POD (bắt được hạn)"),
        ("far", "FAR (báo động giả)"), ("r", "Tương quan SPEI-3"), ("rmse", "RMSE SPEI-3"),
        ("coverage", "Độ phủ khoảng 80%"), ("persistence_ba", "BA của Persistence")]


def table(title, by_h):
    print(f"\n{title}")
    print(f"  {'':24s}{'h1':>9s}{'h2':>9s}{'h3':>9s}")
    for key, label in ROWS:
        cells = []
        for h in ("h1", "h2", "h3"):
            v = by_h.get(h, {}).get(key)
            cells.append(f"{v * 100:8.1f}%" if isinstance(v, float) and key not in ("r", "rmse") else
                         f"{v:9.2f}" if isinstance(v, float) else f"{'—':>9s}")
        print(f"  {label:24s}{''.join(cells)}")


def main():
    cfg = load_config()
    reports, model_dir = get_path(cfg, "reports"), get_path(cfg, "models") / "v1"
    bad = frozen.check(model_dir)
    print("Mô hình v1 đóng băng:", "đúng mã băm" if not bad else f"SAI {bad}")
    print("Lần chấm tập test duy nhất:", (reports / "TEST_RUN.lock").read_text().strip())
    test = json.loads((reports / "test_results.json").read_text())
    n = test["h1"]["n"]
    table(f"TẬP TEST 01/2022–09/2025 ({n} dòng mỗi tầm, kết quả chính thức)", test)
    for h, s in test.items():
        print(f"  {h}: tiêu chí đăng ký trước {s['pass']}")
    fwd_path = reports / "forward" / "forward_results.json"
    if fwd_path.exists():
        fwd = json.loads(fwd_path.read_text())
        months = fwd["issue_months"]
        table(f"SAU TẬP TEST {months[0]}–{months[-1]} ({fwd['horizons']['h1']['n']} dòng, "
              f"{fwd['horizons']['h1']['droughts']} dòng hạn, kiểm chứng sơ bộ)", fwd["horizons"])
        print("  Cổng kiểm tra:", {k: "đạt" if g["ok"] else "KHÔNG ĐẠT" for k, g in fwd["gates"].items()})


if __name__ == "__main__":
    main()
