"""Tầng 1 của hệ khuyến nghị: áp luật tất định trong rules.yaml. Không gọi LLM."""
import operator

import yaml

from mekong.config import ROOT, rpath

OPS = {">=": operator.ge, ">": operator.gt, "<=": operator.le, "<": operator.lt, "==": operator.eq}
RANK = {"low": 0, "medium": 1, "high": 2}
LEVEL_VI = ["Thấp", "Trung bình", "Cao"]
DEFAULTS = dict(p_drought_h1=0.0, p_drought_h2=0.0, p_drought_h3=0.0, p_drought_max=0.0, p_wet_max=0.0, sri_rank_max=0,
                month=1, coastal=1, bss_h2_ok=False)


def load_rules(path=None):
    return yaml.safe_load(rpath(path or ROOT / "rules.yaml").read_text(encoding="utf-8"))


def load_agri(cfg):
    return yaml.safe_load((rpath(cfg["paths"]["external"]) / "agri_profile.yaml").read_text(encoding="utf-8"))


def _sources(keys, agri):
    tol, out = agri["salinity_tolerance"], []
    for k in keys:
        if k.startswith("tol:"):
            crop = k[4:]
            out.append(dict(title=f"Ngưỡng chịu mặn: {tol[crop]['name']}", source="data/external/agri_profile.yaml",
                            note="giá trị tham khảo, cần đối chiếu khuyến cáo Bộ NN&MT"))
        elif k == "season":
            out.append(dict(title="Lịch thời vụ lúa ĐBSCL", source="data/external/agri_profile.yaml", note="giá trị tham khảo"))
        elif k == "qcvn":
            out.append(dict(title="Nước sinh hoạt: clorua ≤ 250 mg/l", source="QCVN 01-1:2018/BYT", note=""))
    return out


def fires(rule, ctx):
    return all(OPS[op](ctx[var], value) for var, op, value in rule["when"])


def apply_rules(rules, ctx, crops, agri):
    """Trả danh sách Action đúng dạng website_ui/src/lib/api/types.ts, đã sắp theo ưu tiên."""
    ctx = {**DEFAULTS, **ctx}
    ctx.update(level=LEVEL_VI[ctx["sri_rank_max"]], tol=agri["salinity_tolerance"], pct_h2=round(ctx["p_drought_h2"] * 100),
               pct_max=round(ctx["p_drought_max"] * 100))
    tol, picked = agri["salinity_tolerance"], []

    def build(rule):
        crop = crops[0] if rule["crop"] == "first" and crops else rule["crop"]
        return dict(rule_id=rule["id"], query=rule["query"], priority=rule["priority"], crop=crop,
                    cropName=tol.get(crop, {}).get("name", crop), title=rule["title"].format(**ctx), why=rule["why"].format(**ctx),
                    explanation=None, sources=_sources(rule["sources"], agri))

    for rule in rules:
        applicable = rule["crop"] in ("first", "domestic") or rule["crop"] in crops
        if not rule.get("default") and applicable and fires(rule, ctx):
            picked.append(build(rule))
    # luật mặc định chỉ dùng khi không có hành động nào ngoài việc theo dõi định kỳ
    if not [a for a in picked if a["priority"] < 3]:
        picked += [build(r) for r in rules if r.get("default")]
    picked.sort(key=lambda a: a["priority"])
    return [dict(id=i + 1, **a) for i, a in enumerate(picked)]


def context(station_fc, station_sri, month, coastal, bss_h2):
    """Biến của luật từ 3 dòng dự báo và 3 dòng SRI của một trạm."""
    p = {int(r.h): r for r in station_fc.itertuples()}
    rank = {int(r.h): RANK[r.level] for r in station_sri.itertuples()}
    return dict(p_drought_h1=float(p[1].p_drought), p_drought_h2=float(p[2].p_drought), p_drought_h3=float(p[3].p_drought),
                p_drought_max=float(max(p[1].p_drought, p[2].p_drought)), p_wet_max=float(max(p[1].p_wet, p[2].p_wet)),
                sri_rank_max=max(rank[1], rank[2]), month=month, coastal=int(coastal), bss_h2_ok=bool(bss_h2 > 0))
