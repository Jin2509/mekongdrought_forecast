"""Phiên bản v2: chọn biến thể đặc trưng ENSO bằng CV theo đúng luật trong prereg_v2.yaml. Không đụng tới v1.

Chạy theo thứ tự:
  python -m mekong.forecasting.variants prepare   dựng dữ liệu có Niño 3.4 vào data/v2 (dùng dữ liệu ngày đã tải
                                                   của forward, tải thêm chỉ số khí hậu)
  python -m mekong.forecasting.variants train     chạy quy trình chọn của v1 (train.py) cho từng biến thể
  python -m mekong.forecasting.variants select    áp luật chọn, ghi reports/v2/selection.json và data/v2/config.yaml
Sau đó (chỉ khi select chọn một biến thể):
  python -m mekong.forecasting.finalize --i-have-registered --version v2 --config data/v2/config.yaml --prereg prereg_v2.yaml
  python -m mekong.forecasting.forward --config data/v2/config.yaml --version v2 --skip-fetch --no-publish

Chỉ ghi vào data/v2/, reports/v2/; models/v2 do finalize ghi. Mọi lựa chọn chỉ dựa trên train + validation.
"""
import argparse
import copy
import json
import shutil
import subprocess
import sys

import yaml

from mekong.config import ROOT, get_path, load_config, rpath

WORKSPACE = ROOT / "data" / "v2"
REPORTS = ROOT / "reports" / "v2"
DAILY_SOURCE = ROOT / "data" / "forward"          # dữ liệu ngày đã tải và kiểm tra bởi mekong.forecasting.forward
ENSO_EXTRA = ["oni", "dmi", "nino34"]
VARIANT_DROP = {"A": [], "B": ["oni_lag2", "oni_lag3"], "C": ["oni_lag2", "oni_lag3", "dmi_lag1"]}
PREFERENCE = ["C", "B", "A"]                       # ít phụ thuộc nguồn công bố chậm trước
TIE = 0.005


def base_config():
    """Config dữ liệu của v2: cùng tham số với v1, thêm Niño 3.4, đường dẫn ghi trong data/v2."""
    cfg = copy.deepcopy(load_config())
    cfg["features"]["climate_indices"] = ENSO_EXTRA
    cfg["period"]["end"] = int(cfg["forecasting"]["forward_issue_end"][:4]) + 1
    cfg["project"]["contact"] = "mekodrought-v2"
    cfg["paths"].update(raw=str(DAILY_SOURCE / "raw"), interim=str(DAILY_SOURCE / "interim"),
                        external=str(WORKSPACE / "external"), processed=str(WORKSPACE / "processed"),
                        reports=str(REPORTS), figures=str(REPORTS / "figures"), logs=str(WORKSPACE / "logs"))
    cfg["forecasting"]["forward_workspace"] = str(WORKSPACE)
    return cfg


def variant_config(name):
    cfg = base_config()
    cfg["forecasting"]["linear_drop"] = cfg["forecasting"]["linear_drop"] + VARIANT_DROP[name]
    cfg["paths"]["reports"] = str(REPORTS / "variants" / name)
    return cfg


def write_config(cfg, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(yaml.safe_dump(cfg, allow_unicode=True, sort_keys=False), encoding="utf-8")
    return path


def run(module, *args):
    subprocess.run([sys.executable, "-m", module, *args], check=True, cwd=ROOT)


def prepare():
    if not (DAILY_SOURCE / "interim").exists():
        raise SystemExit("Chưa có data/forward/interim: chạy python -m mekong.forecasting.forward trước")
    path = write_config(base_config(), WORKSPACE / "data_config.yaml")
    run("mekong.ingestion.external", "--config", str(path))
    run("mekong.features.build", "--config", str(path))


def train():
    for name in VARIANT_DROP:
        run("mekong.forecasting.train", "--config", str(write_config(variant_config(name), WORKSPACE / f"config_{name}.yaml")))


def _mean_oof_ba(reports):
    selected = json.loads((reports / "cv_selected.json").read_text())
    per_h = {h: selected[h]["oof"]["ba"] for h in ("1", "2", "3")}
    return sum(per_h.values()) / 3, per_h, {h: selected[h]["oof"]["r"] for h in ("1", "2", "3")}


def select():
    """Luật chọn của prereg_v2.yaml: trung bình BA OOF ba tầm cao nhất; hòa trong 0,005 thì ưu tiên C, B, A;
    không biến thể nào hơn v1 quá 0,005 thì giữ v1."""
    v1_mean, v1_ba, v1_r = _mean_oof_ba(get_path(load_config(), "reports"))
    scored = {n: _mean_oof_ba(REPORTS / "variants" / n) for n in VARIANT_DROP}
    best = max(m for m, _, _ in scored.values())
    chosen = next(n for n in PREFERENCE if scored[n][0] >= best - TIE)
    keep_v1 = scored[chosen][0] <= v1_mean + TIE
    out = dict(
        rule=yaml.safe_load((ROOT / "prereg_v2.yaml").read_text(encoding="utf-8"))["selection_rule"],
        v1=dict(mean_oof_ba=v1_mean, oof_ba=v1_ba, oof_r=v1_r),
        variants={n: dict(mean_oof_ba=m, oof_ba=b, oof_r=r, dropped=VARIANT_DROP[n]) for n, (m, b, r) in scored.items()},
        chosen=None if keep_v1 else chosen,
        decision="giữ v1: không biến thể nào hơn v1 trên CV quá 0,005" if keep_v1 else f"phát hành v2 = biến thể {chosen}")
    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / "selection.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
    if not keep_v1:
        src = REPORTS / "variants" / chosen
        for f in src.iterdir():
            if f.is_file():
                shutil.copy2(f, REPORTS / f.name)
        cfg = variant_config(chosen)
        cfg["paths"]["reports"] = str(REPORTS)
        write_config(cfg, WORKSPACE / "config.yaml")
    print(json.dumps(out, ensure_ascii=False, indent=1))


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("step", choices=["prepare", "train", "select"])
    step = ap.parse_args(argv).step
    dict(prepare=prepare, train=train, select=select)[step]()


if __name__ == "__main__":
    main()
