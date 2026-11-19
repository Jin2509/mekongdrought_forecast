"""Chỉ số đánh giá: BA, POD, FAR, CSI, HSS, RPSS, BSS, skill RMSE, độ phủ, bootstrap theo tháng."""
import numpy as np
from sklearn.metrics import balanced_accuracy_score, confusion_matrix

from mekong.forecasting.common import classes


def ba(y_cls, pred):
    return float(balanced_accuracy_score(y_cls, pred))


def rps(p, y_cls):
    o = np.eye(3)[y_cls]
    return float(np.mean(np.sum((np.cumsum(p, 1) - np.cumsum(o, 1)) ** 2, 1)))


def scores(y_spei, pred, p=None, clim=None, spei_hat=None, q10=None, q90=None, persistence=None):
    y = classes(y_spei)
    tp = int(((y == 0) & (pred == 0)).sum()); fp = int(((y != 0) & (pred == 0)).sum())
    fn = int(((y == 0) & (pred != 0)).sum()); tn = int(((y != 0) & (pred != 0)).sum())
    n = tp + fp + fn + tn
    e = ((tp + fn) * (tp + fp) + (tn + fn) * (tn + fp)) / n
    out = dict(n=n, accuracy=float((y == pred).mean()), ba=ba(y, pred), pod=tp / max(tp + fn, 1), far=fp / max(tp + fp, 1),
               csi=tp / max(tp + fp + fn, 1), hss=(tp + tn - e) / max(n - e, 1e-9),
               confusion=confusion_matrix(y, pred, labels=[0, 1, 2]).tolist())
    if p is not None:
        b = (y == 0).astype(float)
        out["rpss"] = 1 - rps(p, y) / rps(clim, y)
        out["bss"] = float(1 - np.mean((p[:, 0] - b) ** 2) / np.mean((clim[:, 0] - b) ** 2))
    if spei_hat is not None:
        out["rmse"] = float(np.sqrt(np.mean((y_spei - spei_hat) ** 2)))
        out["r"] = float(np.corrcoef(y_spei, spei_hat)[0, 1])
    if spei_hat is not None and persistence is not None:
        out["skill_rmse"] = 1 - out["rmse"] / float(np.sqrt(np.mean((y_spei - persistence) ** 2)))
    if q10 is not None:
        out["coverage"] = float(np.mean((y_spei >= q10) & (y_spei <= q90)))
    return out


def bootstrap_ci(dates, y_cls, pred, base=None, n_boot=1000, seed=42):
    """KTC 95% của BA, lấy mẫu theo tháng. base != None: KTC của hiệu số BA (mô hình - base)."""
    rng = np.random.default_rng(seed)
    months = np.unique(dates)
    idx = {m: np.flatnonzero(dates == m) for m in months}
    vals = []
    for _ in range(n_boot):
        ii = np.concatenate([idx[m] for m in rng.choice(months, len(months))])
        if len(np.unique(y_cls[ii])) == 3:
            vals.append(ba(y_cls[ii], pred[ii]) - (ba(y_cls[ii], base[ii]) if base is not None else 0))
    return float(np.percentile(vals, 2.5)), float(np.percentile(vals, 97.5))


def ui_metrics(split, by_h, baselines, target=0.6):
    """Đúng dạng Metrics trong website_ui/src/lib/api/types.ts."""
    horizons = []
    for h, s in by_h.items():
        c = np.array(s["confusion"], float)
        horizons.append(dict(h=h, confusion=s["confusion"], recall=(np.diag(c) / c.sum(1).clip(min=1)).tolist(),
                             balanced_accuracy=s["ba"]))
    return dict(split=split, classes=["Hạn", "Bình thường", "Ẩm"], target=target, horizons=horizons,
                baselines=[dict(model=k, ba=v) for k, v in baselines.items()])
