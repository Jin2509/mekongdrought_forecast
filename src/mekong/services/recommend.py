"""Hệ khuyến nghị: áp luật tất định trong rules.yaml và gắn căn cứ từ fact đã duyệt. Không gọi LLM."""
import operator

import yaml

from mekong.config import ROOT, rpath

OPS = {">=": operator.ge, ">": operator.gt, "<=": operator.le, "<": operator.lt, "==": operator.eq}
LEVEL_VI = ["Thấp", "Trung bình", "Cao"]
DEFAULTS = dict(p_drought_h1=0.0, p_drought_h2=0.0, p_drought_h3=0.0, p_drought_max=0.0, p_wet_max=0.0, spei_rank_max=0,
                month=1, coastal=1, bss_h2_ok=False)


def load_rules(path=None):
    return yaml.safe_load(rpath(path or ROOT / "rules.yaml").read_text(encoding="utf-8"))


def load_agri(cfg):
    return yaml.safe_load((rpath(cfg["paths"]["external"]) / "agri_profile.yaml").read_text(encoding="utf-8"))


def fact_index(facts):
    """facts.csv đã duyệt -> {fact_id: dòng}. Luật trích nguồn bằng khóa `fact:<fact_id>`."""
    return {r["fact_id"]: r for r in facts.to_dict("records")}


def _sources(keys, agri, facts=None):
    tol, out, facts = agri["salinity_tolerance"], [], facts or {}
    for k in keys:
        if k.startswith("fact:"):
            f = facts.get(k[5:])
            if f:                                     # fact chưa duyệt hoặc đã xóa thì không trích
                out.append(dict(title=f"{f['title']} (tr. {f['page']})", source=f["url"], note=f["quote"][:200]))
        elif k.startswith("tol:"):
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


def apply_rules(rules, ctx, crops, agri, facts=None):
    """Trả danh sách Action đúng dạng website_ui/src/lib/api/types.ts, đã sắp theo ưu tiên."""
    ctx = {**DEFAULTS, **ctx}
    ctx.update(level=LEVEL_VI[ctx["spei_rank_max"]], tol=agri["salinity_tolerance"], pct_h2=round(ctx["p_drought_h2"] * 100),
               pct_max=round(ctx["p_drought_max"] * 100))
    tol, picked = agri["salinity_tolerance"], []

    def build(rule):
        crop = crops[0] if rule["crop"] == "first" and crops else rule["crop"]
        return dict(rule_id=rule["id"], query=rule["query"], priority=rule["priority"], crop=crop,
                    cropName=tol.get(crop, {}).get("name", crop), title=rule["title"].format(**ctx), why=rule["why"].format(**ctx),
                    explanation=None, sources=_sources(rule["sources"], agri, facts))

    for rule in rules:
        applicable = rule["crop"] in ("first", "domestic") or rule["crop"] in crops
        if not rule.get("default") and applicable and fires(rule, ctx):
            picked.append(build(rule))
    # luật mặc định chỉ dùng khi không có hành động nào ngoài việc theo dõi định kỳ
    if not [a for a in picked if a["priority"] < 3]:
        picked += [build(r) for r in rules if r.get("default")]
    picked.sort(key=lambda a: a["priority"])
    return [dict(id=i + 1, **a) for i, a in enumerate(picked)]


def spei_rank(q50):
    """Mức hạn theo SPEI-3 dự báo (q50): ≤ -1 là Cao, ≤ -0,5 là Trung bình, còn lại Thấp. Ngưỡng do nhóm đặt, chưa kiểm định."""
    return 2 if q50 <= -1.0 else 1 if q50 <= -0.5 else 0


def context(station_fc, month, coastal, bss_h2):
    """Biến của luật từ 3 dòng dự báo của một trạm. Chỉ dùng xác suất và SPEI-3 dự báo, không dùng SRI."""
    p = {int(r.h): r for r in station_fc.itertuples()}
    rank = {h: spei_rank(p[h].q50) for h in (1, 2)}
    return dict(p_drought_h1=float(p[1].p_drought), p_drought_h2=float(p[2].p_drought), p_drought_h3=float(p[3].p_drought),
                p_drought_max=float(max(p[1].p_drought, p[2].p_drought)), p_wet_max=float(max(p[1].p_wet, p[2].p_wet)),
                spei_rank_max=max(rank[1], rank[2]), month=month, coastal=int(coastal), bss_h2_ok=bool(bss_h2 > 0))


def _province_ok(fact, station):
    return not station or bool({station, "DBSCL"} & set(fact.get("provinces", "DBSCL").split("|")))


def _overlap(query, fact):
    words = set(query.lower().split())
    text = f"{fact['statement']} {fact.get('action', '')} {fact['quote']}".lower()
    return sum(w in text for w in words)


def evidence(rule, crop, station, facts, limit=2):
    """Fact đã duyệt làm căn cứ cho một hành động: khớp cây/con và chủ đề trong `evidence` của luật, đúng tỉnh.

    Thứ tự: số từ của `query` của luật xuất hiện trong fact (nhiều trước), cây/con và chủ đề xếp trước trong danh sách
    của luật, fact có con số, văn bản hiệu lực mới hơn.
    """
    spec = rule.get("evidence")
    if not spec:
        return []
    crops = [crop if c == "action" else c for c in spec["crops"]]
    topics = spec["topics"]
    found = [f for f in (facts or {}).values()
             if f["crop"] in crops and f["topic"] in topics and _province_ok(f, station)]
    found.sort(key=lambda f: f.get("effective_date", ""), reverse=True)
    found.sort(key=lambda f: (-_overlap(rule["query"], f), crops.index(f["crop"]), topics.index(f["topic"]),
                              f.get("value", "") == ""))
    return found[:limit]


def attach_evidence(actions, rules, station, facts):
    """explanation = tóm tắt các fact căn cứ; sources thêm câu trích nguyên văn và số trang. Không có fact thì giữ None."""
    by_id = {r["id"]: r for r in rules}
    for action in actions:
        found = evidence(by_id[action["rule_id"]], action["crop"], station, facts)
        if not found:
            continue
        action["explanation"] = " ".join(f["statement"] for f in found)
        cited = {s["note"] for s in action["sources"]}
        action["sources"] = action["sources"] + [
            dict(title=f"{f['title']} (tr. {f['page']})", source=f["url"], note=f["quote"][:200])
            for f in found if f["quote"][:200] not in cited]
    return actions
