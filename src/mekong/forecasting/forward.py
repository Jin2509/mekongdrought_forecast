"""Đánh giá forward: mô hình đóng băng models/v1 dự báo các tháng phát hành sau tập test, đối chiếu SPEI-3 thật mới tải.

Chạy:  python -m mekong.forecasting.forward               tải dữ liệu mới, dựng đặc trưng, dự báo, chấm, công bố
       python -m mekong.forecasting.forward --skip-fetch  dùng dữ liệu đã tải trong vùng làm việc forward
       python -m mekong.forecasting.forward --config data/v2/config.yaml --version v2 --skip-fetch --no-publish
                                                          chấm một phiên bản khác trên dữ liệu đã dựng của nó

Không ghi vào data/raw, data/external, data/interim, data/processed, models/, prereg.yaml, reports/TEST_RUN.lock hay
các kết quả test trong reports/. Dữ liệu cũ được chép sang vùng làm việc (forecasting.forward_workspace), dữ liệu mới
chỉ tải vào đó; các bước ingestion, quality, features chạy với config sinh riêng cho vùng này.

Bốn cổng phải qua trước khi chấm, kết quả ghi trong forward_results.json:
  frozen       mã băm models/v1 khớp FROZEN.sha256
  locked       mọi file đã khóa (MANIFEST, kết quả test, prereg, model) giữ nguyên mã băm trước và sau khi chạy
  data         dữ liệu dựng lại cho đúng SPEI-3 và nhãn của bảng gốc ở mọi tháng của bảng gốc
  replication  đường dự báo forward cho lại đúng reports/test_pred_h*.csv trên tập test

Đầu ra: reports/forward/forward_pred_h{h}.csv, reports/forward/forward_results.json,
        data/serving/<tháng> cho các tháng phát hành forward (API đọc ở đây).
"""
import argparse
import copy
import hashlib
import json
import shutil
import subprocess
import sys
from datetime import datetime

import numpy as np
import pandas as pd
import yaml

from mekong.config import ROOT, get_path, load_config, rpath, setup_logging
from mekong.forecasting.common import HORIZONS, classes, load_full, target_month
from mekong.forecasting.evaluate import ba, scores
from mekong.forecasting.predict import explain_rows, forecast_rows, load_bundle, ym
from mekong.services.monthly import Producer
from mekong.services.publish import write_shared

STEPS = ["mekong.ingestion.open_meteo", "mekong.ingestion.external", "mekong.quality.validate", "mekong.features.build"]
COPIED = ["raw", "external"]              # dữ liệu cũ chép sang vùng làm việc để chỉ tải phần còn thiếu
WORKSPACE_PATHS = ["raw", "external", "interim", "processed", "reports", "figures"]
TOLERANCE = 1e-6
PRED_COLS = ["date", "station", "target", "y", "spei_pred", "q10", "q90", "cls", "p0", "p1", "p2", "spei3_issue"]


def forward_config(cfg):
    """Config cho vùng làm việc: cùng tham số, đường dẫn ghi trỏ vào workspace, năm cuối đủ cho cửa sổ forward."""
    ws = rpath(cfg["forecasting"]["forward_workspace"])
    out = copy.deepcopy(cfg)
    for key in WORKSPACE_PATHS:
        out["paths"][key] = str(ws / key)
    out["paths"]["logs"] = str(ws / "logs")
    out["period"]["end"] = int(cfg["forecasting"]["forward_issue_end"][:4]) + 1
    out["project"]["contact"] = "mekodrought-forward"     # User-Agent không chứa thông tin cá nhân
    return ws, out


def locked_files(cfg, version="v1"):
    """Các file không được đổi: dữ liệu thô trong MANIFEST, kết quả test, đăng ký trước và mô hình đóng băng."""
    manifest = ROOT / "data" / "MANIFEST.sha256"
    files = [ROOT / line.split(maxsplit=1)[1].strip() for line in manifest.read_text().splitlines() if line.strip()]
    reports = get_path(cfg, "reports")
    files += [manifest, ROOT / "prereg.yaml", reports / "TEST_RUN.lock", reports / "test_results.json",
              reports / "metrics_test.json", reports / "test_diagnostics.json", reports / "cv_selected.json"]
    files += [reports / f"{p}_h{h}.csv" for h in HORIZONS for p in ("test_pred", "oof")]
    files += sorted((get_path(cfg, "models") / version).iterdir())
    files += [get_path(cfg, "processed") / n for n in ("dataset_monthly_full.csv", "dataset_monthly_ml.csv")]
    return [f for f in files if f.is_file()]


def digest(paths):
    return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}


def prepare_workspace(cfg, ws, fcfg):
    """Chép dữ liệu cũ một lần (không sửa bản gốc) và ghi config của vùng làm việc."""
    for key in COPIED:
        src, dst = get_path(cfg, key), rpath(fcfg["paths"][key])
        dst.mkdir(parents=True, exist_ok=True)
        for f in src.iterdir():
            if f.is_file() and not (dst / f.name).exists():
                shutil.copy2(f, dst / f.name)
    path = ws / "config.yaml"
    path.write_text(yaml.safe_dump(fcfg, allow_unicode=True, sort_keys=False), encoding="utf-8")
    return path


def data_gate(old, new, columns):
    """Sai lệch lớn nhất giữa bảng gốc và bảng dựng lại trên các tháng của bảng gốc."""
    m = old.merge(new, on=["date", "station"], suffixes=("_old", "_new"))
    diffs = {c: float(np.nanmax(np.abs(m[f"{c}_old"] - m[f"{c}_new"]))) for c in columns}
    missing = len(old) - len(m)
    return dict(ok=missing == 0 and max(diffs.values()) <= TOLERANCE, rows=len(m), missing_rows=missing,
                max_abs_diff={k: round(v, 9) for k, v in diffs.items()})


def predict_months(full, bundle, months):
    """Dự báo của mô hình đóng băng cho các tháng phát hành, kèm SPEI-3 thật ở tháng đích nếu đã có."""
    spei = full.set_index(["date", "station"])["spei3"]
    frames = {h: [] for h in HORIZONS}
    for month in months:
        rows = full[full["date"] == month].reset_index(drop=True)
        fc = forecast_rows(rows, bundle)
        for h in HORIZONS:
            f = fc[fc["h"] == h].reset_index(drop=True)
            target = rows["date"] + pd.DateOffset(months=h)
            frames[h].append(pd.DataFrame(dict(
                date=rows["date"], station=rows["station"], target=ym(target),
                y=[spei.get((t, s), np.nan) for t, s in zip(target, rows["station"])],
                spei_pred=f["q50"], q10=f["q10"], q90=f["q90"], cls=f["cls"],
                p0=f["p_drought"], p1=f["p_normal"], p2=f["p_wet"], spei3_issue=rows["spei3"])))
    return {h: pd.concat(frames[h], ignore_index=True)[PRED_COLS] for h in HORIZONS}


def replication_gate(cfg, bundle, original_full):
    """Đường dự báo forward chạy trên các tháng test phải cho lại đúng dự báo test đã khóa."""
    reports, worst = get_path(cfg, "reports"), {}
    test_months = sorted(pd.read_csv(reports / "test_pred_h1.csv", parse_dates=["date"])["date"].unique())
    preds = predict_months(original_full, bundle, test_months)
    for h in HORIZONS:
        locked = pd.read_csv(reports / f"test_pred_h{h}.csv", parse_dates=["date"])
        m = locked.merge(preds[h], on=["date", "station"], suffixes=("_locked", ""))
        worst[h] = dict(rows=len(m), cls_mismatch=int((m["cls_locked"] != m["cls"]).sum()),
                        max_abs_diff=float(max(np.abs(m[f"{c}_locked"] - m[c]).max() for c in ("spei_pred", "q10", "q90", "p0", "p1", "p2"))))
    ok = all(v["rows"] == len(pd.read_csv(reports / f"test_pred_h{h}.csv")) and v["cls_mismatch"] == 0
             and v["max_abs_diff"] <= TOLERANCE for h, v in worst.items())
    return dict(ok=ok, horizons={str(h): v for h, v in worst.items()})


def score(pred, bundle, h):
    """Cùng độ đo với tập test, chỉ trên các dòng đã có SPEI-3 thật ở tháng đích."""
    d = pred[pred["y"].notna()]
    if d.empty:
        return dict(n=0)
    tm = target_month(d["date"], h)
    clim = bundle["drought"][h]["clim"][tm]
    p, ys = d[["p0", "p1", "p2"]].to_numpy(), d["y"].to_numpy()
    s = scores(ys, d["cls"].to_numpy(), p, clim, d["spei_pred"].to_numpy(), d["q10"].to_numpy(), d["q90"].to_numpy(),
               d["spei3_issue"].to_numpy())
    pers = d["spei3_issue"].to_numpy()
    y = classes(ys)
    s.update(persistence_ba=ba(y, classes(pers)), persistence_r=float(np.corrcoef(ys, pers)[0, 1]),
             persistence_rmse=float(np.sqrt(np.mean((ys - pers) ** 2))), droughts=int((y == 0).sum()),
             issue_months=[ym(pd.Series([m]))[0] for m in sorted(d["date"].unique())])
    if len(np.unique(y)) < 3:
        s["ba_note"] = "Thiếu lớp trong các tháng đã quan sát; BA chỉ tham khảo."
    return {k: (v if not isinstance(v, float) or np.isfinite(v) else None) for k, v in s.items()}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-fetch", action="store_true")
    ap.add_argument("--config", default=None, help="config của phiên bản cần chấm (mặc định config.yaml, tức v1)")
    ap.add_argument("--version", default="v1")
    ap.add_argument("--no-publish", action="store_true", help="không ghi data/serving (website giữ phiên bản đang chạy)")
    ap.add_argument("--prereg", default=None,
                    help="file đăng ký trước có independent_window: chấm riêng tháng hậu kiểm và tháng độc lập")
    args = ap.parse_args(argv)
    base = load_config()                          # dữ liệu gốc đã khóa và kết quả test của v1
    cfg = load_config(args.config)
    log = setup_logging("forward", cfg)
    bundle = load_bundle(cfg, args.version)       # dừng nếu mã băm của phiên bản sai
    locked = locked_files(base) + (locked_files(cfg, args.version) if args.version != "v1" else [])
    before = digest(locked)

    ws, fcfg = forward_config(cfg)
    if not args.skip_fetch:
        config_path = prepare_workspace(cfg, ws, fcfg)
        for mod in STEPS:
            log.info("chạy %s", mod)
            subprocess.run([sys.executable, "-m", mod, "--config", str(config_path)], check=True, cwd=ROOT)

    full = load_full(fcfg)
    gates = dict(frozen=dict(ok=True))
    gates["data"] = data_gate(load_full(base), full, ["spei1", "spei3", "spei6", "spei12"]
                              + [f"target_spei3_h{h}" for h in HORIZONS])
    gates["replication"] = replication_gate(cfg, bundle, load_full(cfg))

    test_end = pd.Timestamp(cfg["forecasting"]["test_end"])
    issue_end = pd.Timestamp(f"{cfg['forecasting']['forward_issue_end']}-01")
    required = bundle["meta"]["linear"]
    ready = full[full[required].notna().all(axis=1)].groupby("date")["station"].nunique()
    months = [m for m, n in ready.items() if test_end < m <= issue_end and n == full["station"].nunique()]
    if not months:
        raise SystemExit("Chưa có tháng phát hành nào sau tập test đủ đặc trưng")
    preds = predict_months(full, bundle, months)

    out_dir = get_path(cfg, "reports") / "forward"
    out_dir.mkdir(parents=True, exist_ok=True)
    for h in HORIZONS:
        preds[h].to_csv(out_dir / f"forward_pred_h{h}.csv", index=False)
    observed_until = full.loc[full["spei3"].notna(), "date"].max()

    if not args.no_publish:
        producer = Producer(cfg, full, bundle)
        write_shared(cfg, full)
        for i, month in enumerate(months):
            rows = full[full["date"] == month].reset_index(drop=True)
            producer.produce(month.strftime("%Y-%m"), forecast_rows(rows, bundle), explain_rows(rows, bundle),
                             move_latest=i == len(months) - 1)

    after = digest(locked)
    changed = sorted(k for k in before if before[k] != after.get(k))
    gates["locked"] = dict(ok=not changed, files=len(before), changed=changed)
    result = dict(
        version=args.version,
        created=datetime.now().isoformat(timespec="seconds"),
        issue_months=[m.strftime("%Y-%m") for m in months],
        issue_window=[ym(pd.Series([test_end + pd.DateOffset(months=1)]))[0], cfg["forecasting"]["forward_issue_end"]],
        observed_until=observed_until.strftime("%Y-%m"),
        gates=gates,
        horizons={f"h{h}": score(preds[h], bundle, h) for h in HORIZONS})
    if args.prereg:
        start, end = yaml.safe_load((ROOT / args.prereg).read_text(encoding="utf-8"))["independent_window"]
        lo, hi = pd.Timestamp(f"{start}-01"), pd.Timestamp(f"{end}-01")
        windows = dict(post_hoc=lambda d: d < lo, independent=lambda d: (d >= lo) & (d <= hi))
        result["independent_window"] = [start, end]
        result["windows"] = {name: {f"h{h}": score(preds[h][keep(preds[h]["date"])], bundle, h) for h in HORIZONS}
                             for name, keep in windows.items()}
    (out_dir / "forward_results.json").write_text(json.dumps(result, ensure_ascii=False, indent=1))
    for name, gate in gates.items():
        log.info("cổng %s: %s", name, "ĐẠT" if gate["ok"] else f"KHÔNG ĐẠT {gate}")
    log.info("tháng phát hành %s đến %s, SPEI-3 thật đến %s", result["issue_months"][0], result["issue_months"][-1],
             result["observed_until"])
    if not all(g["ok"] for g in gates.values()):
        raise SystemExit("Có cổng kiểm tra không đạt; xem reports/forward/forward_results.json")


if __name__ == "__main__":
    main()
