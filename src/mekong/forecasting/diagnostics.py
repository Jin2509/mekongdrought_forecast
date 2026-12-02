"""Chẩn đoán bổ sung cho kết quả test đã đóng băng. Chỉ đọc dự báo đã lưu, không huấn luyện hay chạy lại test.

Chạy:  python -m mekong.forecasting.diagnostics
Đầu vào: reports/test_pred_h*.csv, reports/oof_h1.csv
Đầu ra:  reports/test_diagnostics.json

So quyết định có hệ số bias với các cách ngây thơ: luôn đoán Bình thường, chọn lớp có xác suất cao nhất
(không bias) và persistence của SPEI-3 tại tháng phát hành.
"""
import json

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, balanced_accuracy_score

from mekong.config import get_path, load_config
from mekong.forecasting.common import HORIZONS, classes


def _share(c):
    return [round(float(x), 4) for x in np.bincount(c, minlength=3) / len(c)]


def horizon(t, h):
    t = t.sort_values(["station", "date"])
    y = classes(t["y"].values)
    argmax = t[["p0", "p1", "p2"]].values.argmax(axis=1)
    persistence = t.groupby("station")["y"].shift(h)      # y tại t-h là SPEI-3 tại tháng phát hành t
    known = persistence.notna()
    drought = t[y == 0]
    station_acc = t.assign(yc=y).groupby("station").apply(lambda g: float((g["cls"] == g["yc"]).mean()), include_groups=False)
    return dict(
        n=len(t), observed_share=_share(y), predicted_share=_share(t["cls"].values),
        always_normal_accuracy=float((y == 1).mean()),
        model=dict(accuracy=float(accuracy_score(y, t["cls"])), ba=float(balanced_accuracy_score(y, t["cls"]))),
        argmax_no_bias=dict(accuracy=float(accuracy_score(y, argmax)), ba=float(balanced_accuracy_score(y, argmax))),
        spei=dict(r_model=float(np.corrcoef(t["y"], t["spei_pred"])[0, 1]),
                  r_persistence=float(np.corrcoef(t["y"][known], persistence[known])[0, 1]),
                  rmse_model=float(np.sqrt(np.mean((t["y"] - t["spei_pred"]) ** 2))),
                  rmse_persistence=float(np.sqrt(np.mean((t["y"][known] - persistence[known]) ** 2)))),
        drought_obs=dict(n=len(drought), issue_months=sorted(drought["date"].dt.strftime("%Y-%m").unique().tolist())),
        station_accuracy=dict(min=float(station_acc.min()), max=float(station_acc.max())),
    )


def main():
    reports = get_path(load_config(), "reports")
    oof = pd.read_csv(reports / "oof_h1.csv")
    out = dict(cv_observed_share=_share(classes(oof["y"].values)))
    for h in HORIZONS:
        out[f"h{h}"] = horizon(pd.read_csv(reports / f"test_pred_h{h}.csv", parse_dates=["date"]), h)
    (reports / "test_diagnostics.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
    print(json.dumps(out, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
