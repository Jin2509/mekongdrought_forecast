"""Nghiệm thu tự động. Chạy:  python -m mekong.acceptance W1 | W2
Mỗi cổng in PASS / FAIL kèm số đo; kết quả ghi vào reports/acceptance_<tuần>.json. Thoát 1 nếu còn FAIL.
"""
import json
import subprocess
import sys

import pandas as pd
import yaml

from mekong.config import ROOT, get_path, load_config
from mekong.forecasting import frozen


def _json(path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def gate_tests(cfg):
    r = subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider"], cwd=ROOT, capture_output=True, text=True)
    return r.returncode == 0, r.stdout.strip().splitlines()[-1]


def gate_split(cfg):
    df = pd.read_csv(get_path(cfg, "processed") / "dataset_monthly_ml.csv", usecols=["date", "split"], parse_dates=["date"])
    t = df[df["split"] == "test"]
    ok = "test_end" in cfg["forecasting"] and len(t) == 585 and str(t["date"].max().date()) == cfg["forecasting"]["test_end"]
    return ok, f"test {len(t)} dòng, đến {t['date'].max().date()}"


def gate_prereg(cfg):
    p = ROOT / "prereg.yaml"
    tag = subprocess.run(["git", "tag", "-l", "prereg-v1"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    return p.exists() and "criteria" in yaml.safe_load(p.read_text()) and bool(tag), f"prereg.yaml={p.exists()}, tag={bool(tag)}"


def gate_oof(cfg):
    s = _json(get_path(cfg, "reports") / "cv_selected.json")
    if not s:
        return False, "chưa có cv_selected.json"
    o = {h: s[h]["oof"] for h in "123"}
    ok = o["1"]["ba"] >= 0.6 and o["2"]["ba"] >= 0.6 and o["3"]["ba"] > o["3"]["persistence_ba"]
    return ok, " ".join(f"h{h}={o[h]['ba']:.3f}" for h in "123") + f" P3={o['3']['persistence_ba']:.3f}"


def gate_gap(cfg):
    p = get_path(cfg, "reports") / "cv_summary.csv"
    s = _json(get_path(cfg, "reports") / "cv_selected.json")
    if not (p.exists() and s):
        return False, "chưa có cv_summary.csv"
    d = pd.read_csv(p)
    g = [float(d[(d.h == int(h)) & (d.C == s[h]["C"]) & (d.w == s[h]["w"])]["gap"].iloc[0]) for h in "123"]
    return max(g) <= 0.15, "gap " + ", ".join(f"{x:.3f}" for x in g)


def gate_rpss_oof(cfg):
    s = _json(get_path(cfg, "reports") / "cv_selected.json")
    if not s:
        return False, "chưa có"
    v = [s[h]["oof"]["rpss"] for h in "123"]
    return min(v) > 0, "RPSS " + ", ".join(f"{x:.3f}" for x in v)


def gate_frozen(cfg):
    d = get_path(cfg, "models") / "v1"
    bad = frozen.check(d) if d.exists() else ["models/v1"]
    lock = (get_path(cfg, "reports") / "TEST_RUN.lock").exists()
    return not bad and lock, f"sai={bad}, lock={lock}"


def gate_test(cfg):
    r = _json(get_path(cfg, "reports") / "test_results.json")
    if not r:
        return False, "chưa có test_results.json"
    return all(all(x["pass"].values()) for x in r.values()), json.dumps({h: x["pass"] for h, x in r.items()})


def _docs(cfg):
    m = pd.read_csv(get_path(cfg, "knowledge") / "manifest.csv")
    return len(m)


def gate_docs30(cfg):
    n = _docs(cfg)
    return n >= 30, f"{n} tài liệu"


def gate_docs60(cfg):
    n = _docs(cfg)
    return n >= 60, f"{n} tài liệu"


def gate_sri(cfg):
    r = _json(get_path(cfg, "reports") / "sri_check.json")
    if not r:
        return False, "chưa có sri_check.json"
    return all(v["high_share"] >= 0.8 for v in r["events"].values()), json.dumps(r["events"])


def gate_serving(cfg):
    s = get_path(cfg, "serving")
    latest = (s / "LATEST").read_text().strip() if (s / "LATEST").exists() else None
    months = [p.name for p in s.iterdir() if p.is_dir() and p.name[:2] == "20"] if s.exists() else []
    return bool(latest) and len(months) >= 100, f"LATEST={latest}, {len(months)} tháng"


def gate_rag(cfg):
    r = _json(get_path(cfg, "reports") / "rag_eval.json")
    if not r:
        return False, "chưa có rag_eval.json"
    return r["n_in"] >= 20 and r["hit5"] >= 0.8 and r["refuse_out"] >= 4, json.dumps(r)


def gate_citation(cfg):
    p = get_path(cfg, "reports") / "rag_manual_grading.csv"
    if not p.exists():
        return False, "chưa có bảng chấm tay"
    d = pd.read_csv(p, dtype=str).fillna("")
    d = d[(d["in_corpus"] == "1") & (d["status"] == "ok")]
    graded = d[(d["correct_1"] != "") & (d["correct_2"] != "")]
    if graded.empty or len(graded) < len(d):
        return False, f"mới chấm {len(graded)}/{len(d)}"
    rate = float(((graded["correct_1"] == "1") & (graded["correct_2"] == "1")).mean())
    return rate >= 0.9, f"trích dẫn đúng {rate:.2f} trên {len(graded)} câu"


GATES = {"W1": [("Toàn bộ pytest", gate_tests), ("Chặn tập test", gate_split), ("Đăng ký trước", gate_prereg),
                ("BA OOF", gate_oof), ("Train - CV <= 0,15", gate_gap), ("RPSS OOF > 0", gate_rpss_oof),
                ("Mô hình đóng băng", gate_frozen), ("Tiêu chí test", gate_test), ("Kho >= 30 tài liệu", gate_docs30)],
         "W2": [("Toàn bộ pytest", gate_tests), ("Mô hình đóng băng", gate_frozen), ("SRI 2016, 2020", gate_sri),
                ("Dữ liệu đã công bố", gate_serving), ("Kho >= 60 tài liệu", gate_docs60), ("Truy hồi và từ chối", gate_rag),
                ("Trích dẫn đúng", gate_citation)]}


def main(argv=None):
    week = (argv or sys.argv[1:])[0]
    cfg = load_config()
    rows = []
    for name, fn in GATES[week]:
        ok, detail = fn(cfg)
        rows.append(dict(gate=name, ok=bool(ok), detail=detail))
        print(f"{'PASS' if ok else 'FAIL'}  {name}: {detail}")
    (get_path(cfg, "reports") / f"acceptance_{week}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1))
    sys.exit(0 if all(r["ok"] for r in rows) else 1)


if __name__ == "__main__":
    main()
