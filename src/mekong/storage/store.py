"""Nạp artifact đã công bố. API chỉ đọc qua lớp này; nạp lại khi LATEST đổi."""
import json
import math

import pandas as pd

from mekong.config import get_path


def clean(v):
    return None if isinstance(v, float) and (math.isnan(v) or math.isinf(v)) else v


class NotFound(Exception):
    pass


class Store:
    def __init__(self, cfg):
        self.cfg = cfg
        self.root = get_path(cfg, "serving", mkdir=True)
        self.stations = {s["id"] for s in cfg["stations"]}
        self._cache, self._shared, self._stamp = {}, {}, None

    def _refresh(self):
        f = self.root / "LATEST"
        stamp = f.stat().st_mtime_ns if f.exists() else None
        if stamp != self._stamp:
            self._cache, self._shared, self._stamp = {}, {}, stamp

    def latest(self):
        self._refresh()
        f = self.root / "LATEST"
        if not f.exists():
            raise NotFound("Chưa có tháng nào được công bố")
        return f.read_text().strip()

    def months(self):
        return sorted(p.name for p in self.root.iterdir() if p.is_dir() and p.name[:2] in ("19", "20"))

    def check_station(self, station):
        if station not in self.stations:
            raise NotFound(f"Không có trạm {station}")

    def _month(self, month):
        month = month or self.latest()
        self._refresh()
        if month not in self._cache:
            d = self.root / month
            if not d.is_dir():
                raise NotFound(f"Chưa có dữ liệu tháng {month}")
            self._cache[month] = dict(
                month=month, forecast=pd.read_csv(d / "forecast.csv"), risk=pd.read_csv(d / "salinity_risk.csv"),
                explain=pd.read_csv(d / "explain.csv"),
                rec=json.loads((d / "recommendations.json").read_text(encoding="utf-8")))
        return self._cache[month]

    def history_frame(self):
        self._refresh()
        if "history" not in self._shared:
            self._shared["history"] = pd.read_csv(self.root / "shared" / "history.csv")
        return self._shared["history"]

    def forecast(self, station, month=None):
        self.check_station(station)
        m = self._month(month)
        fc = m["forecast"][m["forecast"]["station"] == station].sort_values("h")
        hist = self.history_frame()
        obs = hist[hist["station"] == station].set_index("date")["spei3"]
        horizons = [dict(h=int(r.h), target=r.target, q50=r.q50, q10=r.q10, q90=r.q90, cls=int(r.cls),
                         probs=dict(drought=r.p_drought, normal=r.p_normal, wet=r.p_wet),
                         observed=clean(float(obs[r.target])) if r.target in obs.index else None) for r in fc.itertuples()]
        return dict(station=station, issued=m["month"], horizons=horizons)

    def history(self, station, start=None, end=None):
        self.check_station(station)
        h = self.history_frame()
        h = h[h["station"] == station]
        h = h[(h["date"] >= (start or "0000")) & (h["date"] <= (end or "9999"))].sort_values("date")
        out = dict(station=station, months=h["date"].tolist())
        for c in h.columns.difference(["date", "station"]):
            out[c] = [clean(float(x)) for x in h[c]]
        return out

    def salinity(self, month=None):
        m = self._month(month)
        version = (get_path(self.cfg, "models") / "v1" / "sri_thresholds.json")
        th = json.loads(version.read_text()) if version.exists() else dict(p60=0.0, p85=0.0, n=0)
        items = []
        for st, g in m["risk"].sort_values("h").groupby("station"):
            items.append(dict(station=st, horizons=[
                dict(h=int(r.h), target=r.target, sri=r.sri, factor=r.factor, dry=bool(r.dry), level=r.level,
                     parts=dict(flow=r.flow, drought=r.drought, wind=r.wind, tide=r.tide)) for r in g.itertuples()]))
        labels = dict(flow="Lưu lượng Tân Châu thấp", drought="Hạn tại chỗ (SPEI-3)", wind="Gió chướng", tide="Triều cường")
        return dict(month=m["month"], thresholds=th, labels=labels, items=items)

    def explain(self, station, h=1, month=None):
        self.check_station(station)
        m = self._month(month)
        e = m["explain"]
        e = e[(e["station"] == station) & (e["h"] == h)]
        if e.empty:
            raise NotFound("Chưa có giải thích cho tháng này")
        values = [dict(feature=r.feature, label=r.label, raw=clean(float(r.raw)), shap=r.shap) for r in e.itertuples()]
        return dict(station=station, h=h, month=m["month"], base=float(e["base"].iloc[0]),
                    prediction=float(e["prediction"].iloc[0]), values=values)

    def metrics(self):
        path = self.root / "shared" / "metrics.json"
        if not path.exists():
            raise NotFound("Chưa có kết quả đánh giá")
        return json.loads(path.read_text(encoding="utf-8"))

    def recommendations(self, station, month=None, crop=None):
        self.check_station(station)
        m = self._month(month)
        r = m["rec"][station]
        actions = [a for a in r["actions"] if not crop or a["crop"] in (crop, "domestic")]
        return dict(station=station, month=m["month"], crops=r["crops"], actions=actions)

    def meta(self):
        months = self.months()
        if not months:
            raise NotFound("Chưa có tháng nào được công bố")
        return dict(firstIssue=months[0], latest=self.latest())
