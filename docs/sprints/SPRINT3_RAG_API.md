---
title: "SPRINT 3: Dự báo live, bộ luật khuyến nghị, RAG có trích dẫn và API"
subtitle: "10/11/2026 – 16/11/2026 · Nhánh week5-rag-api · Khối 9–10, 12 của FLOW_DU_AN.md · bản có code, cập nhật 29/10/2026"
---

# 0. Vị trí và cách đọc

| Sprint | Ngày | Khối FLOW | Trạng thái |
|--------|------|-----------|-----------|
| 1 | 27/10 – 02/11 | 1–6 | Xong |
| 2 | 03/11 – 09/11 | 7–8 | Xong |
| **3** (file này) | 10/11 – 16/11 | Dự báo live (tầng 5), 9 RAG, 10 luật, 12 API | |
| 4 | 17/11 – 23/11 | 11, 13–15 | |

**Điều kiện bắt đầu:** tag `model-v1`, `make check-model` OK, `predict.py` chạy được, `sri_thresholds.json`, tài liệu ≥ 35, nhãn ≥ 60.

Code trong file này đã chạy trên bản sao cách ly: **27 test luật**, **6 test RAG** (encoder băm từ + client Claude giả, không tốn tiền, không cần torch), **6 test API** (dữ liệu tổng hợp). Phần cần mô hình thật (bge-m3, reranker, Claude) chưa chạy được vì kho tài liệu hiện có **0 file**.

# 1. Đối chiếu với FLOW_DU_AN.md

| Yêu cầu FLOW | Hiện thực ở | Thay đổi so với sprint cũ |
|---|---|---|
| 7.1: "nên làm gì" do **luật** (kiểm thử được), LLM chỉ giải thích + dẫn nguồn | `rules.yaml` + `services/recommend.py`; `rag/generate.py` chỉ nhận hành động đã chọn | Như cũ, đủ code |
| 7.2: ví dụ luật sầu riêng / lúa Đông Xuân / tôm | 3 luật đầu của `rules.yaml` đúng điều kiện FLOW + 9 luật khác | Mới |
| 7.3: mỗi luật 1 test kích hoạt + 1 test không kích hoạt, 100% pass | `tests.fire/skip` nằm **ngay trong** `rules.yaml`; pytest tự sinh | Thêm luật không thể quên viết test |
| 7.1: BM25 top-20 + bge-m3 top-20 → RRF → **reranker** → top-5; lọc tỉnh, < 3 đoạn thì nới | `rag/retrieve.py`, `rag.rerank: true` | Sprint cũ để reranker là "Could"; nay **bật mặc định**, tắt được khi thiếu RAM |
| 7.1: Claude API, **citations bật**; điểm truy hồi thấp → **từ chối, không bịa** | `rag/generate.py` | Đã kiểm SDK `anthropic` 2.3: `client.beta.messages.create(..., betas=[...], fallbacks="default")` |
| 7.3: Hit@5 ≥ 0,8 trên **40 câu**; trích dẫn đúng ≥ 90%; **5 câu ngoài phạm vi**, từ chối ≥ 4/5 | `rag/evaluate.py`, `eval_questions.csv` | Sprint cũ 30 + 10 câu; nay đúng FLOW: 40 trong kho + 5 ngoài kho (khuyến khích thêm 5) |
| 7.3: kho ≥ 60 tài liệu, phủ 13 tỉnh và 6 nhóm cây/con | `rag/corpus_status.py` | Sprint cũ hạ xuống 40 |
| 8.2: `/forecast?month=&h=`, `/history`, `/salinity`, `/advice?province=&crop=&month=`, `/metrics`, `/explain` | `api/main.py` | Giữ thêm tên UI đang dùng (`/salinity-risk`, `/recommendations`, `/stations`, `/chat`, `/health`) làm bí danh |
| 8.3 bước 1: API đọc CSV trước | `Store` nạp file một lần khi khởi động | `DATA_BACKEND=db` dành cho Sprint 4 |
| 5.1 tầng 5: dự báo live lưu kèm dấu thời gian + mã băm trước khi có quan trắc | Bước 3.1: commit + tag `live-2026-10` + SHA-256 | Thêm SHA-256 vào commit message |

# 2. Hai tầng của hệ khuyến nghị

```
 forecast_<tháng>.csv (p_drought, p_wet h1–h3) ─┐
 salinity_risk.csv (sri, level h1–h3) ───────────┼─► TẦNG 1: rules.yaml (tất định, có test)
 agri_profile.yaml (cây/con của tỉnh) ───────────┤     -> danh sách hành động + ưu tiên + 1 truy vấn/hành động
 tháng phát hành, ven biển ──────────────────────┘                 │
                                                                   ▼
                          TẦNG 2: truy hồi lai -> top-5 đoạn -> Claude (citations) -> giải thích + trích dẫn
                                  điểm thấp -> "Chưa có khuyến cáo chính thức", KHÔNG gọi LLM
```

# 3. Triển khai chi tiết

## 3.1. Dự báo live 2026-10 (Thứ Ba 10/11, buổi sáng)

**Vì sao đúng ngày 10/11:** ERA5 trễ ~7 ngày; đến 10/11 mới đủ tháng 10. Mô hình đã đóng băng trước, đáp án (SPEI-3 tháng 11–01) chưa tồn tại → **dự báo tiến thật** (tầng 5).

```bash
make check-raw                         # [ĐỔI] ở ONI/DMI/lưu lượng là kỳ vọng (G3)
make fetch external validate build     # dữ liệu đến hết 2026-10
make check-dataset && make compare-snapshot
make check-model                       # FROZEN OK, nếu không: DỪNG
make predict MONTH=2026-10             # --allow-lag-fallback đã bật trong Makefile; xem cột data_note
make sri
SHA=$(shasum -a 256 data/processed/forecast_2026-10.csv | cut -c1-16)
git add -f data/processed/forecast_2026-10.csv data/processed/salinity_risk.csv
git commit -m "Dự báo live 2026-10 (model-v1, sha256 $SHA)"
git tag live-2026-10 && git push origin live-2026-10     # dấu thời gian công khai trên remote
```

**Kiểm tra:** 39 dòng, không NaN, `model_version = model-v1`; nếu `data_note` khác rỗng (DMI/GloFAS chậm) thì ghi vào báo cáo.

*Nếu Sprint 2 còn nợ SRI/C4:* làm nốt chiều 10/11 – ngày 11/11.

## 3.2. Bộ luật khuyến nghị dùng chung (10–11/11)

**Thiết kế:**

1. **Dữ liệu, không phải code:** mỗi luật là một mục YAML: `id`, `crop`, `priority` (1 khẩn / 2 nên làm / 3 theo dõi, khớp UI), `when`, `title`, `why`, `query` (câu truy hồi cho tầng 2), `tests`.
2. **Biến:** `p_drought_h{1,2,3}`, `p_wet_h*`, `sri_h*`, `sri_level_h*` (thứ tự low < medium < high), `*_max`, `month`, `coastal`.
3. **Ngưỡng ‰ theo cây (M8):** chèn từ `agri_profile.yaml` bằng `{tol.<cây>.<trường>}`. Mức SRI là **tương đối** (phân vị); câu `why` nói rõ ngưỡng gây hại của cây để người đọc tự đối chiếu với đo thực địa. Chuyển SRI → ‰ bằng hồi quy chỉ làm khi có ≥ 60 nhãn (Sprint 2 `labels.py`).
4. **Gộp tỉnh/thành 2025:** chạy luật cho **từng trạm thành viên**, gộp theo `title`, giữ ưu tiên cao nhất, ghi `stations` (không lấy trung bình để khỏi mất cảnh báo cục bộ).
5. **Giải thích:** nếu có `advice_<tháng>.json` (3.6) thì gắn `explanation` + trích dẫn vào hành động.

**File mới `data/external/rules.yaml`:**

```yaml
# Bộ luật khuyến nghị tất định (FLOW 7.1–7.2). Backend (services/recommend.py) và UI cùng đọc file này.
# Biến dùng trong `when`:
#   p_drought_h{1,2,3}, p_wet_h{1,2,3}, p_drought_max, p_wet_max        xác suất từ forecast_<tháng>.csv
#   sri_h{1,2,3}, sri_level_h{1,2,3}, sri_level_max                     từ salinity_risk.csv (low < medium < high)
#   month (tháng phát hành 1–12), coastal (0/1)
# Toán tử: ">=", ">", "<=", "<", "==", "in". `all` = mọi điều kiện đúng; `any` = ít nhất một.
# crop: luật chỉ xét khi tỉnh có cây/con này trong agri_profile.yaml (domestic = mọi tỉnh).
# tests.fire / tests.skip: đầu vào tối thiểu để luật PHẢI / KHÔNG ĐƯỢC kích hoạt (pytest tự sinh test).
# Ngưỡng ‰ trong `why` lấy từ agri_profile.yaml -> cần đối chiếu khuyến cáo chính thức trước khi báo cáo.
version: 1
rules:
  - id: durian_store_freshwater
    crop: durian
    priority: 1
    when: {all: [{var: sri_level_h1, op: ">=", value: medium}, {var: month, op: in, value: [1, 2, 3, 4]}]}
    title: "Trữ nước ngọt, đo độ mặn trước mỗi lần tưới sầu riêng"
    why: "Nguy cơ mặn {sri_level_h1} tháng tới; sầu riêng bị hại từ {tol.durian.damage}‰."
    query: "ngưỡng độ mặn tưới sầu riêng trữ nước ngọt mùa khô"
    tests: {fire: {sri_level_h1: high, month: 2}, skip: {sri_level_h1: high, month: 7}}

  - id: durian_prepare_two_months
    crop: durian
    priority: 1
    when: {all: [{var: sri_level_h2, op: "==", value: high}, {var: sri_level_h1, op: "<", value: medium}]}
    title: "Chuẩn bị ao/bồn trữ nước cho vườn sầu riêng trước đợt mặn sau 2 tháng"
    why: "Mặn tháng tới còn thấp nhưng nguy cơ Cao ở tháng thứ 2."
    query: "chuẩn bị trữ nước vườn sầu riêng trước xâm nhập mặn"
    tests: {fire: {sri_level_h2: high, sri_level_h1: low}, skip: {sri_level_h2: medium, sri_level_h1: low}}

  - id: rice_early_dong_xuan
    crop: rice
    priority: 1
    when: {all: [{var: p_drought_h2, op: ">=", value: 0.5}, {var: month, op: in, value: [10, 11]}]}
    title: "Xuống giống Đông Xuân sớm, chọn giống ngắn ngày chịu mặn"
    why: "P(Hạn) sau 2 tháng = {p_drought_h2:%} ≥ 50% khi đang vào vụ Đông Xuân."
    query: "lịch xuống giống Đông Xuân sớm né hạn mặn giống lúa chịu mặn"
    tests: {fire: {p_drought_h2: 0.6, month: 10}, skip: {p_drought_h2: 0.3, month: 10}}

  - id: rice_sluice_operation
    crop: rice
    priority: 2
    when: {all: [{var: sri_level_max, op: ">=", value: medium}]}
    title: "Vận hành cống ngăn mặn, chỉ lấy nước khi độ mặn < {tol.rice.min_safe}‰"
    why: "Nguy cơ mặn {sri_level_max} trong 3 tháng tới; lúa bị hại từ {tol.rice.damage}‰."
    query: "vận hành cống ngăn mặn lấy nước tưới lúa ngưỡng độ mặn"
    tests: {fire: {sri_level_h3: medium}, skip: {sri_level_h1: low}}

  - id: rice_delay_he_thu
    crop: rice
    priority: 2
    when: {all: [{var: p_drought_h1, op: ">=", value: 0.5}, {var: month, op: in, value: [3, 4]}]}
    title: "Lùi lịch xuống giống Hè Thu đến khi có mưa ổn định"
    why: "P(Hạn) tháng tới = {p_drought_h1:%} ≥ 50% trước thời vụ Hè Thu."
    query: "lịch thời vụ Hè Thu xuống giống khi có mưa hạn đầu mùa"
    tests: {fire: {p_drought_h1: 0.7, month: 4}, skip: {p_drought_h1: 0.7, month: 9}}

  - id: drought_water_saving
    crop: rice
    priority: 2
    when: {all: [{var: p_drought_max, op: ">=", value: 0.4}]}
    title: "Tưới tiết kiệm (ướt khô xen kẽ), nạo vét kênh nội đồng trữ nước"
    why: "Xác suất hạn cao nhất trong 3 tháng tới là {p_drought_max:%}."
    query: "tưới ướt khô xen kẽ tiết kiệm nước nạo vét kênh mương hạn hán"
    tests: {fire: {p_drought_h3: 0.45}, skip: {p_drought_h1: 0.2}}

  - id: domestic_water_coastal
    crop: domestic
    priority: 1
    when: {all: [{var: coastal, op: "==", value: 1}, {var: sri_level_max, op: "==", value: high}]}
    title: "Trữ nước sinh hoạt cho hộ dân vùng ven biển"
    why: "Nguy cơ mặn Cao tại tỉnh ven biển; nước sinh hoạt yêu cầu clorua ≤ {tol.domestic.max_chloride_mg_l} mg/l."
    query: "trữ nước sinh hoạt hộ gia đình mùa hạn mặn ven biển"
    tests: {fire: {coastal: 1, sri_level_h1: high}, skip: {coastal: 0, sri_level_h1: high}}

  - id: coconut_no_salty_irrigation
    crop: coconut
    priority: 2
    when: {all: [{var: sri_level_max, op: ">=", value: medium}]}
    title: "Không tưới dừa bằng nước có độ mặn > {tol.coconut.damage}‰; giữ ẩm gốc bằng rơm, xơ dừa"
    why: "Nguy cơ mặn {sri_level_max}; dừa an toàn dưới {tol.coconut.min_safe}‰."
    query: "chăm sóc dừa mùa khô mặn tủ gốc giữ ẩm ngưỡng mặn"
    tests: {fire: {sri_level_h2: high}, skip: {sri_level_h2: low}}

  - id: fruit_store_water
    crop: fruit_general
    priority: 2
    when: {all: [{var: sri_level_h1, op: ">=", value: medium}, {var: month, op: in, value: [12, 1, 2, 3, 4, 5]}]}
    title: "Trữ nước ngọt cho vườn cây ăn trái, đắp bờ bao ngăn mặn"
    why: "Nguy cơ mặn {sri_level_h1} tháng tới; cây ăn trái bị hại từ {tol.fruit_general.damage}‰."
    query: "vườn cây ăn trái trữ nước ngọt đắp bờ bao ngăn mặn"
    tests: {fire: {sri_level_h1: medium, month: 1}, skip: {sri_level_h1: low, month: 1}}

  - id: vegetables_mulch
    crop: vegetables
    priority: 2
    when: {all: [{var: p_drought_h1, op: ">=", value: 0.4}]}
    title: "Che phủ luống rau, tưới nhỏ giọt vào sáng sớm"
    why: "P(Hạn) tháng tới = {p_drought_h1:%}."
    query: "che phủ luống rau tưới nhỏ giọt chống hạn"
    tests: {fire: {p_drought_h1: 0.5}, skip: {p_drought_h1: 0.1}}

  - id: shrimp_salinity_high
    crop: shrimp
    priority: 2
    when: {all: [{var: sri_level_h1, op: "==", value: high}]}
    title: "Theo dõi độ mặn ao nuôi hằng ngày, tránh vượt {tol.shrimp.optimal_high}‰"
    why: "Nguy cơ mặn Cao tháng tới; tôm nước lợ phù hợp {tol.shrimp.optimal_low}–{tol.shrimp.optimal_high}‰."
    query: "quản lý độ mặn ao nuôi tôm nước lợ mùa khô"
    tests: {fire: {sri_level_h1: high}, skip: {sri_level_h1: medium}}

  - id: shrimp_wet_drop
    crop: shrimp
    priority: 3
    when: {all: [{var: p_wet_max, op: ">=", value: 0.4}]}
    title: "Chuẩn bị vôi, khoáng khi mưa nhiều làm độ mặn ao giảm đột ngột"
    why: "Khả năng tháng ẩm trong 3 tháng tới = {p_wet_max:%}."
    query: "mưa lớn độ mặn ao tôm giảm đột ngột xử lý"
    tests: {fire: {p_wet_h2: 0.5}, skip: {p_wet_h2: 0.1}}
```

**File mới `src/mekong/services/recommend.py`:**

```python
"""Hệ khuyến nghị tầng 1: luật tất định (FLOW 7.1). Quyết định "nên làm gì" do luật, LLM chỉ giải thích.

Chạy:  python -m mekong.services.recommend --station BT --month 2026-10
API:   recommend_station(cfg, station, month), recommend_unit(cfg, members, month)
"""
import argparse
import json
import re
from functools import lru_cache

import pandas as pd
import yaml

from mekong.config import get_path, load_config

LEVEL_RANK = {"low": 0, "medium": 1, "high": 2}
LEVEL_VI = {"low": "Thấp", "medium": "Trung bình", "high": "Cao"}
OPS = {">=": lambda a, b: a >= b, ">": lambda a, b: a > b, "<=": lambda a, b: a <= b,
       "<": lambda a, b: a < b, "==": lambda a, b: a == b, "in": lambda a, b: a in b}


@lru_cache
def _load_yaml(path):
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f)


def load_rules(cfg):
    return _load_yaml(str(get_path(cfg, "external") / "rules.yaml"))["rules"]


def load_agri(cfg):
    return _load_yaml(str(get_path(cfg, "external") / "agri_profile.yaml"))


def make_context(month, coastal, **values):
    """Ngữ cảnh mặc định 'không có rủi ro' + giá trị truyền vào; tự tính các biến *_max."""
    ctx = {"month": month, "coastal": coastal}
    for h in (1, 2, 3):
        ctx.update({f"p_drought_h{h}": 0.0, f"p_wet_h{h}": 0.0, f"sri_h{h}": 0.0, f"sri_level_h{h}": "low"})
    ctx.update(values)
    ctx["p_drought_max"] = max(ctx[f"p_drought_h{h}"] for h in (1, 2, 3))
    ctx["p_wet_max"] = max(ctx[f"p_wet_h{h}"] for h in (1, 2, 3))
    ctx["sri_level_max"] = max((ctx[f"sri_level_h{h}"] for h in (1, 2, 3)), key=LEVEL_RANK.get)
    return ctx


def _value(v):
    return LEVEL_RANK[v] if isinstance(v, str) and v in LEVEL_RANK else v


def check(cond, ctx):
    if "all" in cond:
        return all(check(c, ctx) for c in cond["all"])
    if "any" in cond:
        return any(check(c, ctx) for c in cond["any"])
    a, b = _value(ctx[cond["var"]]), cond["value"]
    b = [_value(x) for x in b] if isinstance(b, list) else _value(b)
    return OPS[cond["op"]](a, b)


def render(text, ctx, tol):
    """'{p_drought_h2:%}' -> '62%'; '{sri_level_h1}' -> 'Cao'; '{tol.rice.damage}' -> '2.0'."""
    def sub(m):
        key, fmt = m.group(1), m.group(2)
        if key.startswith("tol."):
            _, crop, field = key.split(".")
            return f"{tol[crop][field]:g}"
        v = ctx[key]
        if fmt == "%":
            return f"{round(100 * v)}%"
        return LEVEL_VI.get(v, str(v)) if isinstance(v, str) else f"{v:g}"
    return re.sub(r"\{([\w.]+)(?::(%))?\}", sub, text)


def evaluate_rules(cfg, ctx, crops):
    agri, out = load_agri(cfg), []
    tol = agri["salinity_tolerance"]
    for r in load_rules(cfg):
        if r["crop"] != "domestic" and r["crop"] not in crops:
            continue
        if check(r["when"], ctx):
            out.append({"rule_id": r["id"], "priority": r["priority"], "crop": r["crop"],
                        "cropName": tol.get(r["crop"], {}).get("name", r["crop"]),
                        "title": render(r["title"], ctx, tol), "why": render(r["why"], ctx, tol),
                        "query": r["query"],
                        "sources": [{"title": f"Luật {r['id']}", "source": "data/external/rules.yaml",
                                     "note": "ngưỡng tham khảo từ agri_profile.yaml"}]})
    return out


def context_for(cfg, station, month):
    proc = get_path(cfg, "processed")
    fc = pd.read_csv(proc / f"forecast_{month}.csv")
    fc = fc[fc["station"] == station].set_index("horizon")
    sal = pd.read_csv(proc / "salinity_risk.csv")
    sal = sal[(sal["station"] == station) & (sal["run_month"] == month)].set_index("horizon")
    coastal = next(int(s["zone"] == "coastal") for s in cfg["stations"] if s["id"] == station)
    vals = {}
    for h in (1, 2, 3):
        vals[f"p_drought_h{h}"] = float(fc.loc[h, "p_drought"])
        vals[f"p_wet_h{h}"] = float(fc.loc[h, "p_wet"])
        if h in sal.index:
            vals[f"sri_h{h}"] = float(sal.loc[h, "sri"])
            vals[f"sri_level_h{h}"] = sal.loc[h, "level"]
    return make_context(int(month[5:]), coastal, **vals)


def _explanations(cfg, month):
    path = get_path(cfg, "processed") / f"advice_{month}.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def recommend_station(cfg, station, month, crop=None):
    crops = load_agri(cfg)["provinces"].get(station, [])
    acts = evaluate_rules(cfg, context_for(cfg, station, month), crops)
    advice = _explanations(cfg, month)
    for a in acts:
        a["stations"] = [station]
        ex = advice.get(f"{station}:{a['rule_id']}")
        if ex:
            a["explanation"], a["sources"] = ex["answer"], a["sources"] + ex["citations"]
    if crop:
        acts = [a for a in acts if a["crop"] in (crop, "domestic")]
    if not acts:
        acts = [{"rule_id": "none", "priority": 3, "crop": None, "cropName": None, "stations": [station],
                 "title": "Chưa có rủi ro đáng kể — theo dõi bản tin tháng tới", "why": "Không luật nào kích hoạt.",
                 "query": "", "sources": []}]
    acts.sort(key=lambda a: a["priority"])
    return {"station": station, "month": month, "crops": crops,
            "actions": [{"id": i + 1, **a} for i, a in enumerate(acts)]}


def recommend_unit(cfg, members, month, crop=None):
    """Tỉnh/thành 2025: chạy luật cho TỪNG trạm thành viên rồi gộp theo title, giữ ưu tiên cao nhất."""
    merged = {}
    for st in members:
        for a in recommend_station(cfg, st, month, crop)["actions"]:
            if a["rule_id"] == "none":
                continue
            cur = merged.get(a["title"])
            if cur is None or a["priority"] < cur["priority"]:
                merged[a["title"]] = {**a, "stations": sorted(set(a["stations"]) | set(cur["stations"] if cur else []))}
            else:
                cur["stations"] = sorted(set(cur["stations"]) | set(a["stations"]))
    acts = sorted(merged.values(), key=lambda a: a["priority"])
    crops = sorted({c for st in members for c in load_agri(cfg)["provinces"].get(st, [])})
    return {"station": ",".join(members), "month": month, "crops": crops,
            "actions": [{**a, "id": i + 1} for i, a in enumerate(acts)]}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--station", required=True)
    ap.add_argument("--month", required=True)
    args = ap.parse_args(argv)
    res = recommend_station(load_config(args.config), args.station, args.month)
    for a in res["actions"]:
        print(f"[P{a['priority']}] {a['title']}  ({a['why']})")


if __name__ == "__main__":
    main()
```

**File mới `tests/test_recommend.py`** (12 luật × 2 + 3 = **27 test**, đã pass):

```python
import pytest

from mekong.config import load_config
from mekong.services.recommend import check, evaluate_rules, load_rules, make_context, render

CFG = load_config()
RULES = load_rules(CFG)


def _ctx(values):
    values = dict(values)
    month, coastal = values.pop("month", 2), values.pop("coastal", 1)
    return make_context(month, coastal, **values)


def test_rule_ids_unique_and_enough():
    ids = [r["id"] for r in RULES]
    assert len(ids) == len(set(ids)) and len(ids) >= 12


@pytest.mark.parametrize("rule", RULES, ids=[r["id"] for r in RULES])
def test_rule_fires(rule):
    acts = evaluate_rules(CFG, _ctx(rule["tests"]["fire"]), [rule["crop"]])
    assert rule["id"] in [a["rule_id"] for a in acts]


@pytest.mark.parametrize("rule", RULES, ids=[r["id"] for r in RULES])
def test_rule_skips(rule):
    acts = evaluate_rules(CFG, _ctx(rule["tests"]["skip"]), [rule["crop"]])
    assert rule["id"] not in [a["rule_id"] for a in acts]


def test_rule_ignored_when_crop_absent():
    rule = next(r for r in RULES if r["crop"] == "durian")
    assert not [a for a in evaluate_rules(CFG, _ctx(rule["tests"]["fire"]), ["rice"]) if a["rule_id"] == rule["id"]]


def test_levels_are_ordinal_and_render():
    ctx = make_context(2, 1, sri_level_h1="high", p_drought_h2=0.62)
    assert check({"var": "sri_level_h1", "op": ">=", "value": "medium"}, ctx)
    assert render("{sri_level_h1} {p_drought_h2:%} {tol.rice.damage}‰", ctx,
                  {"rice": {"damage": 2.0}}) == "Cao 62% 2‰"
```

**Kiểm tra:** `pytest tests/test_recommend.py` 100% pass; `python -m mekong.services.recommend --station BT --month 2026-10` in danh sách hành động hợp lý.

**Đồng bộ với UI:** sau Sprint 4, UI chỉ lấy hành động từ `/recommendations`, hàm `rules()` trong `mock.js` không còn chạy ở bản build (R10: luật chỉ còn ở một nơi).

## 3.3. Xử lý tài liệu và dựng chỉ mục (11–12/11)

**Cài thêm:** `pip install pypdf rank-bm25 underthesea sentence-transformers` (Linux/Docker: `pip install torch --index-url https://download.pytorch.org/whl/cpu` **trước**).

**Thêm vào `config.yaml`:**

```yaml
# --- RAG và khuyến nghị (mekong.rag, mekong.services) ---
rag:
  embed_model: BAAI/bge-m3
  rerank: true                             # FLOW 7.1; tắt nếu máy chủ thiếu RAM (~2 GB)
  rerank_model: BAAI/bge-reranker-v2-m3
  chunk_words: 350
  chunk_max_words: 500
  overlap_words: 60
  top_k_each: 20
  top_k: 5
  rrf_k: 60
  min_province_chunks: 3
  min_score: 0.5                           # CHỈNH bằng `rag.evaluate --tune` trên 20 câu đầu, rồi khóa
  llm_model: claude-opus-5-5
  llm_effort: low
  monthly_budget_usd: 5

# --- Web API (mekong.api); khác khóa `api:` của Open-Meteo đã có ---
web_api:
  allowed_origins: ["http://localhost:5173"]   # ghi đè bằng biến môi trường ALLOWED_ORIGINS khi deploy
  chat_per_hour: 20
```

> Lưu ý: `config.yaml` đã có khóa `api:` cho Open-Meteo, nên phần web dùng tên `web_api:` để không ghi đè.

**Thuật toán (`rag/ingest.py`):**

1. Đọc `manifest.csv` (đã thêm `effective_date`, `status` ở Sprint 1).
2. Trích văn bản từng trang bằng `pypdf`. Nếu có file `.txt` cùng tên (bản OCR Tesseract `-l vie`, trang cách nhau bằng `\f`) thì dùng file đó.
3. > 50% trang gần như rỗng → ghi `needs_ocr.csv`, bỏ qua; OCR tay tối đa 5 tài liệu quan trọng.
4. Làm sạch: **NFC** (chữ "ế" có thể lưu 1 hoặc 2 ký tự); bỏ dòng lặp ở > 50% số trang (đầu/chân trang); bỏ số trang đứng riêng; nối từ gạch nối cuối dòng.
5. Chia đoạn theo cấu trúc: cắt tại `Chương`, `Điều n`, `Mục n`, `I.`, `1.`, `a)`; ghép khúc liền nhau tới ~350 từ (≤ 500); cho phép vắt qua trang; giữ **tiêu đề cha** (Chương/Điều/Mục). Khúc > 500 từ hoặc tài liệu không cấu trúc: cửa sổ 350 từ, chồng 60.
6. Embedding `bge-m3` (chuẩn hóa) cho `tiêu đề tài liệu + tiêu đề cha + nội dung`.
7. Bỏ đoạn có cosine > 0,95 với đoạn liền trước cùng tài liệu.
8. Ghi `chunks.jsonl`, `embeddings.npy`, `needs_ocr.csv`.

**File mới `src/mekong/rag/ingest.py`:**

```python
"""Xử lý kho tài liệu và dựng chỉ mục RAG (FLOW 7.1).

Chạy:  python -m mekong.rag.ingest [--no-embed]
Đầu vào: data/knowledge/manifest.csv + file trong data/knowledge/raw/ (PDF hoặc .txt đã OCR)
Đầu ra:  data/knowledge/index/chunks.jsonl, embeddings.npy, needs_ocr.csv
Cài thêm: pip install pypdf sentence-transformers   (Docker/Linux: torch bản CPU trước)
"""
import argparse
import json
import logging
import re
import unicodedata
from collections import Counter

import numpy as np
import pandas as pd

from mekong.config import get_path, load_config, setup_logging
from mekong.rag.corpus_status import split_list

log = logging.getLogger("rag.ingest")

# Điểm cắt tự nhiên của văn bản hành chính/kỹ thuật tiếng Việt
HEADING = re.compile(r"^\s*(Chương\s+[IVXLC\d]+|Điều\s+\d+|Mục\s+\d+|[IVX]{1,4}\.\s|\d{1,2}\.\s|[a-zđ]\)\s)",
                     re.IGNORECASE)


def read_pages(path):
    """Danh sách văn bản theo trang. .txt (đã OCR) phân trang bằng ký tự \\f."""
    if path.suffix.lower() == ".txt":
        return path.read_text(encoding="utf-8").split("\f")
    from pypdf import PdfReader
    return [p.extract_text() or "" for p in PdfReader(path).pages]


def clean_pages(pages):
    """NFC, bỏ đầu/chân trang lặp (> 50% số trang), bỏ số trang đứng riêng, nối từ bị gạch nối."""
    pages = [unicodedata.normalize("NFC", p) for p in pages]
    if len(pages) >= 4:
        counts = Counter(ln.strip() for p in pages for ln in set(p.splitlines()) if ln.strip())
        repeated = {ln for ln, n in counts.items() if n > len(pages) / 2}
    else:
        repeated = set()
    out = []
    for p in pages:
        lines = [ln for ln in p.splitlines()
                 if ln.strip() and ln.strip() not in repeated and not re.fullmatch(r"\s*(Trang\s*)?\d{1,4}\s*", ln)]
        out.append(re.sub(r"(\w)-\n(\w)", r"\1\2", "\n".join(lines)))
    return out


def segments(pages):
    """[(tiêu_đề_cha, văn bản, trang)] cắt tại các dòng tiêu đề; cho phép đoạn vắt qua trang."""
    segs, heading, buf, start = [], "", [], 1
    for pno, page in enumerate(pages, start=1):
        for ln in page.splitlines():
            if HEADING.match(ln) and buf:
                segs.append((heading, " ".join(buf), start))
                buf, start = [], pno
            if HEADING.match(ln) and len(ln) < 160:
                heading = ln.strip() if re.match(r"\s*(Chương|Điều|Mục|[IVX]{1,4}\.)", ln, re.I) else heading
            buf.append(ln.strip())
    if buf:
        segs.append((heading, " ".join(buf), start))
    return segs


def chunk_document(pages, target=350, max_words=500, overlap=60):
    """Ghép các khúc liên tiếp tới ~target từ (≤ max_words); khúc quá dài cắt cửa sổ cố định có chồng."""
    chunks, cur, cur_head, cur_page = [], [], "", 1

    def flush():
        if cur:
            chunks.append({"heading": cur_head, "text": " ".join(cur), "page": cur_page})

    for head, text, page in segments(pages):
        words = text.split()
        if len(words) > max_words:                     # không có cấu trúc / khúc quá dài
            flush()
            cur = []
            step = target - overlap
            for i in range(0, len(words), step):
                chunks.append({"heading": head, "text": " ".join(words[i:i + target]), "page": page})
                if i + target >= len(words):
                    break
            continue
        if cur and len(cur) + len(words) > target:
            flush()
            cur = []
        if not cur:
            cur_head, cur_page = head, page
        cur += words
    flush()
    return chunks


def embed_texts(texts, model_name, batch=16):
    from sentence_transformers import SentenceTransformer
    model = SentenceTransformer(model_name)
    return model.encode(texts, batch_size=batch, normalize_embeddings=True, show_progress_bar=True)


def dedupe(chunks, emb, thr=0.95):
    """Bỏ đoạn có cosine > thr với đoạn đứng trước trong CÙNG tài liệu."""
    keep = [0] if len(chunks) else []
    for i in range(1, len(chunks)):
        if not (chunks[i]["doc_id"] == chunks[i - 1]["doc_id"] and float(emb[i] @ emb[i - 1]) > thr):
            keep.append(i)
    return [chunks[i] for i in keep], emb[keep]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--no-embed", action="store_true", help="chỉ chia đoạn (kiểm tra nhanh, không cần torch)")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    setup_logging("ingest", cfg)
    rc, kdir = cfg["rag"], get_path(cfg, "knowledge")
    out_dir = kdir / "index"
    out_dir.mkdir(parents=True, exist_ok=True)
    man = pd.read_csv(kdir / "manifest.csv", dtype=str).fillna("")
    chunks, needs_ocr = [], []
    for doc in man.to_dict("records"):
        path = kdir / "raw" / doc["file"]
        ocr = path.with_suffix(".txt")
        pages = clean_pages(read_pages(ocr if ocr.exists() else path))
        empty = sum(len(p.split()) < 20 for p in pages)
        if pages and empty / len(pages) > 0.5:
            needs_ocr.append({"doc_id": doc["doc_id"], "file": doc["file"], "empty_pages": empty, "pages": len(pages)})
            continue
        for k, c in enumerate(chunk_document(pages, rc["chunk_words"], rc["chunk_max_words"], rc["overlap_words"])):
            chunks.append({"id": f"{doc['doc_id']}#{k}", "doc_id": doc["doc_id"], "title": doc["title"],
                           "issuer": doc["issuer"], "year": doc["year"], "url": doc["url"],
                           "provinces": split_list(doc["provinces"]), "topics": split_list(doc["topics"]),
                           "effective_date": doc.get("effective_date", ""), "status": doc.get("status") or "active",
                           **c})
    pd.DataFrame(needs_ocr, columns=["doc_id", "file", "empty_pages", "pages"]).to_csv(out_dir / "needs_ocr.csv", index=False)
    if not args.no_embed and chunks:
        texts = [f"{c['title']}\n{c['heading']}\n{c['text']}" for c in chunks]
        emb = embed_texts(texts, rc["embed_model"])
        chunks, emb = dedupe(chunks, emb)
        np.save(out_dir / "embeddings.npy", emb.astype(np.float32))
    with open(out_dir / "chunks.jsonl", "w", encoding="utf-8") as f:
        for c in chunks:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")
    lens = [len(c["text"].split()) for c in chunks]
    missing = set(man["doc_id"]) - {c["doc_id"] for c in chunks} - {d["doc_id"] for d in needs_ocr}
    log.info("%d đoạn từ %d tài liệu; TB %.0f từ, dài nhất %d từ; %d cần OCR; thiếu đoạn: %s",
             len(chunks), man["doc_id"].nunique(), np.mean(lens) if lens else 0, max(lens, default=0),
             len(needs_ocr), sorted(missing) or "không")


if __name__ == "__main__":
    main()
```

**Lệnh:** `make ingest` (lần đầu tải bge-m3 ~2 GB). Chạy nhanh không cần torch: `python -m mekong.rag.ingest --no-embed` để kiểm chia đoạn.

**Kiểm tra:** log in số đoạn, độ dài TB/lớn nhất, số tài liệu cần OCR, tài liệu không có đoạn nào (phải rỗng); không đoạn nào > 600 từ.

## 3.4. Truy hồi lai (12–13/11)

**Thuật toán (`rag/retrieve.py`):**

1. **Lọc hiệu lực:** bỏ đoạn `status = superseded` (nếu còn lại rỗng thì giữ tất cả).
2. **Lọc tỉnh:** giữ đoạn có mã trạm hoặc `DBSCL` trong `provinces`; **< 3 đoạn** thì dùng toàn kho và trả cờ `relaxed_province`.
3. **Mở rộng truy vấn:** gió chướng ↔ gió đông bắc; nước lợ ↔ nước mặn; ‰ ↔ g/l; hạn mặn ↔ xâm nhập mặn.
4. **BM25** (tách từ `underthesea`, dự phòng tách khoảng trắng) top-20; **dense** (cosine bge-m3) top-20.
5. **RRF:** `điểm = Σ 1/(60 + hạng)`.
6. **Reranker** `bge-reranker-v2-m3` (cross-encoder, sigmoid về [0, 1]) chấm lại danh sách hợp nhất → top-5. Khi tắt reranker: cùng nấc 5% điểm RRF thì đoạn có `effective_date` mới hơn đứng trước.
7. Trả `hits` (kèm `rrf`, `cosine`, `rerank`), `top_score` (= điểm reranker, hoặc cosine khi tắt reranker) dùng cho quyết định từ chối.

**File mới `src/mekong/rag/retrieve.py`:**

```python
"""Truy hồi lai (FLOW 7.1): BM25 top-20 + bge-m3 top-20 -> Reciprocal Rank Fusion -> reranker -> top-5.

Chạy:  python -m mekong.rag.retrieve "ngưỡng mặn tưới sầu riêng" --province BT
Lọc theo tỉnh (< 3 đoạn thì nới sang toàn kho); bỏ tài liệu 'superseded' (trừ khi không còn gì).
Cài thêm: pip install rank-bm25 underthesea sentence-transformers
"""
import argparse
import json
import re
import unicodedata

import numpy as np

from mekong.config import get_path, load_config

SYNONYMS = {"gió chướng": "gió đông bắc", "nước lợ": "nước mặn", "‰": "g/l", "hạn mặn": "xâm nhập mặn"}


def tokenize(text):
    text = unicodedata.normalize("NFC", text.lower())
    try:
        from underthesea import word_tokenize
        return [t.replace(" ", "_") for t in word_tokenize(text) if re.search(r"\w", t)]
    except ImportError:                      # dự phòng: tách theo khoảng trắng
        return re.findall(r"\w+", text)


def expand(query):
    q = query.lower()
    return query + " " + " ".join(v for k, v in SYNONYMS.items() if k in q)


def rrf(rankings, k=60):
    """rankings: list các danh sách chỉ số đã xếp hạng -> {chỉ số: Σ 1/(k + hạng)} (hạng bắt đầu từ 1)."""
    score = {}
    for ranking in rankings:
        for r, idx in enumerate(ranking, start=1):
            score[idx] = score.get(idx, 0.0) + 1.0 / (k + r)
    return score


class Retriever:
    """Nạp chỉ mục một lần (API gọi khi khởi động). encoder/reranker có thể tiêm vào để test."""

    def __init__(self, cfg, encoder=None, reranker=None, chunks=None, embeddings=None):
        from rank_bm25 import BM25Okapi
        self.rc = cfg["rag"]
        idx = get_path(cfg, "knowledge") / "index"
        if chunks is None:
            chunks = [json.loads(ln) for ln in open(idx / "chunks.jsonl", encoding="utf-8")]
            embeddings = np.load(idx / "embeddings.npy")
        self.chunks, self.emb = chunks, np.asarray(embeddings, dtype=np.float32)
        self.bm25 = BM25Okapi([tokenize(f"{c['title']} {c['heading']} {c['text']}") for c in chunks])
        self.encoder = encoder or self._load_encoder(self.rc["embed_model"])
        self.reranker = reranker if reranker is not None else (
            self._load_reranker(self.rc["rerank_model"]) if self.rc.get("rerank") else None)

    @staticmethod
    def _load_encoder(name):
        from sentence_transformers import SentenceTransformer
        m = SentenceTransformer(name)
        return lambda texts: m.encode(texts, normalize_embeddings=True)

    @staticmethod
    def _load_reranker(name):
        from sentence_transformers import CrossEncoder
        m = CrossEncoder(name)
        return lambda q, texts: 1 / (1 + np.exp(-np.asarray(m.predict([(q, t) for t in texts]))))

    def _candidates(self, province):
        ids = np.arange(len(self.chunks))
        active = [i for i in ids if self.chunks[i].get("status", "active") != "superseded"] or list(ids)
        if province:
            local = [i for i in active if province in self.chunks[i]["provinces"] or "DBSCL" in self.chunks[i]["provinces"]]
            if len(local) >= self.rc["min_province_chunks"]:
                return np.array(local), False
        return np.array(active), bool(province)

    def search(self, query, province=None, k=None):
        k, n = k or self.rc["top_k"], self.rc["top_k_each"]
        cand, relaxed = self._candidates(province)
        q = expand(query)
        bm = self.bm25.get_scores(tokenize(q))[cand]
        cos = self.emb[cand] @ np.asarray(self.encoder([q]))[0]
        by_bm, by_cos = cand[np.argsort(-bm)[:n]], cand[np.argsort(-cos)[:n]]
        fused = rrf([list(by_bm), list(by_cos)], self.rc["rrf_k"])
        cos_of = dict(zip(cand, cos))
        order = sorted(fused, key=lambda i: -fused[i])
        if self.reranker is not None:
            rr = self.reranker(query, [self.chunks[i]["text"] for i in order])
            rer = dict(zip(order, rr))
            order = sorted(order, key=lambda i: -rer[i])
        else:
            rer = {}
            # điểm RRF cùng nấc 5% (so với điểm cao nhất): đoạn có effective_date mới hơn đứng trước
            top = max(fused.values())
            order = sorted(order, key=lambda i: str(self.chunks[i].get("effective_date", "")), reverse=True)
            order = sorted(order, key=lambda i: -int(fused[i] / top / 0.05))
        hits = []
        for i in order[:k]:
            c = self.chunks[i]
            hits.append({**c, "rrf": fused[i], "cosine": float(cos_of[i]), "rerank": float(rer[i]) if rer else None,
                         "score": float(rer[i]) if rer else float(cos_of[i])})
        return {"hits": hits, "relaxed_province": relaxed,
                "top_score": max((h["score"] for h in hits), default=0.0)}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("query")
    ap.add_argument("--province")
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)
    res = Retriever(load_config(args.config)).search(args.query, args.province)
    for h in res["hits"]:
        print(f"{h['score']:.3f}  {h['doc_id']} tr.{h['page']}  {h['heading'][:50]}  | {h['text'][:100]}…")


if __name__ == "__main__":
    main()
```

**Lệnh:** `python -m mekong.rag.retrieve "ngưỡng mặn tưới sầu riêng" --province BT`

**Kiểm tra:** 5 truy vấn tay hợp lý; < 2 giây/truy vấn sau khi mô hình đã nạp.

## 3.5. Sinh câu trả lời có trích dẫn (13–14/11)

**Thuật toán (`rag/generate.py`):**

1. Truy hồi top-5. `top_score < rag.min_score` → trả `"Chưa có khuyến cáo chính thức trong kho tài liệu cho câu hỏi này."`, **không gọi LLM**, `status = no_document`.
2. Mỗi đoạn là một **document block** (`source.type = text`), `title = "<tên tài liệu> (tr. n)"`, `context = tiêu đề cha`, `citations.enabled = true` (bật cho **mọi** block: API yêu cầu tất cả hoặc không).
3. Gọi `client.beta.messages.create` với `model = claude-opus-5-5`, `output_config.effort = "low"`, `max_tokens = 2000`, `betas = ["server-side-fallback-2026-07-01"]`, `fallbacks = "default"` (tự chuyển mô hình khi bị từ chối vì phân loại an toàn). Không gửi `temperature/top_p` (Opus 5.5 trả 400) và không gửi `thinking: disabled` (cũng 400).
4. Lỗi: `RateLimitError` → báo quá tải; `APIStatusError`/`APIConnectionError` → báo lỗi tạm thời; không ném lỗi lên API.
5. Đọc kết quả: kiểm `stop_reason` trước (`refusal` → câu từ chối; `max_tokens` → đánh dấu `truncated`), ghép các khối `text`, thu `citations` (`cited_text` nguyên văn + `document_index` → tài liệu, trang).
6. Ghi `logs/llm_usage.csv` (ngày, mô hình, token vào/ra, USD theo giá $4/$20 mỗi triệu token của Opus 5.5) để `/chat` kiểm ngân sách tháng.

**Prompt hệ thống (cố định, ngắn):** chỉ dùng tài liệu được cung cấp; không tự đưa số; thiếu thì nói "tài liệu chưa đề cập"; tiếng Việt, ≤ 6 câu, hành động cụ thể.

**Cài thêm:** `pip install "anthropic>=2.3"`; `ANTHROPIC_API_KEY` trong `.env` (đã gitignore).

**File mới `src/mekong/rag/generate.py`:**

```python
"""Sinh lời giải thích có trích dẫn nguyên văn bằng Claude (FLOW 7.1). LLM KHÔNG quyết định khuyến nghị.

Chạy:  python -m mekong.rag.generate "Khi nào ngừng tưới sầu riêng bằng nước sông?" --province BT
Quy tắc: điểm truy hồi cao nhất < rag.min_score -> TỪ CHỐI, không gọi LLM.
Cần: pip install anthropic ; biến môi trường ANTHROPIC_API_KEY (trong .env, không commit).
"""
import argparse
import csv
from datetime import date

from mekong.config import get_path, load_config

REFUSAL = "Chưa có khuyến cáo chính thức trong kho tài liệu cho câu hỏi này."
SYSTEM = (
    "Bạn là trợ lý khuyến nông cho Đồng bằng sông Cửu Long. Chỉ dùng thông tin trong các tài liệu được cung cấp. "
    "Không tự đưa ra con số không có trong tài liệu. Nếu tài liệu không đề cập, nói rõ 'tài liệu chưa đề cập'. "
    "Trả lời bằng tiếng Việt, tối đa 6 câu, ưu tiên hành động cụ thể nông dân làm được."
)
PRICE_PER_MTOK = {"claude-opus-5-5": (4.00, 20.00)}     # USD vào / ra; cập nhật khi đổi mô hình


def usage_path(cfg):
    return get_path(cfg, "logs", mkdir=True) / "llm_usage.csv"


def log_usage(cfg, model, usage):
    p_in, p_out = PRICE_PER_MTOK.get(model, (0, 0))
    cost = (usage.input_tokens * p_in + usage.output_tokens * p_out) / 1e6
    path = usage_path(cfg)
    new = not path.exists()
    with open(path, "a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if new:
            w.writerow(["date", "model", "input_tokens", "output_tokens", "usd"])
        w.writerow([date.today().isoformat(), model, usage.input_tokens, usage.output_tokens, f"{cost:.5f}"])


def month_spend(cfg, today=None):
    """Tổng USD đã dùng trong tháng hiện tại (cho ngân sách /chat)."""
    path, prefix = usage_path(cfg), (today or date.today()).isoformat()[:7]
    if not path.exists():
        return 0.0
    with open(path, encoding="utf-8") as f:
        return sum(float(r["usd"]) for r in csv.DictReader(f) if r["date"].startswith(prefix))


def documents(hits):
    """Mỗi đoạn truy hồi là 1 document block bật citations (tất cả hoặc không block nào)."""
    return [{"type": "document",
             "source": {"type": "text", "media_type": "text/plain", "data": h["text"]},
             "title": f"{h['title']} (tr. {h['page']})",
             "context": h.get("heading") or None,
             "citations": {"enabled": True}} for h in hits]


def parse_response(resp, hits):
    """Ghép các khối text; thu citations (cited_text nguyên văn + tài liệu nguồn)."""
    parts, cites = [], []
    for block in resp.content:
        if block.type != "text":
            continue
        parts.append(block.text)
        for c in getattr(block, "citations", None) or []:
            h = hits[c.document_index]
            cites.append({"title": h["title"], "source": h.get("url") or h["doc_id"], "page": h["page"],
                          "cited_text": c.cited_text, "doc_id": h["doc_id"]})
    return "".join(parts).strip(), cites


def answer(cfg, question, province, retriever, client=None):
    rc = cfg["rag"]
    res = retriever.search(question, province)
    if not res["hits"] or res["top_score"] < rc["min_score"]:
        return {"answer": REFUSAL, "citations": [], "used_llm": False, "status": "no_document",
                "top_score": res["top_score"]}
    import anthropic
    client = client or anthropic.Anthropic()
    content = documents(res["hits"]) + [{"type": "text", "text": f"Tỉnh: {province or 'ĐBSCL'}. Câu hỏi: {question}"}]
    try:
        resp = client.beta.messages.create(
            model=rc["llm_model"], max_tokens=2000, system=SYSTEM,
            output_config={"effort": rc["llm_effort"]},
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            messages=[{"role": "user", "content": content}])
    except anthropic.RateLimitError:
        return {"answer": "Hệ thống đang quá tải, vui lòng thử lại sau.", "citations": [], "used_llm": False,
                "status": "rate_limited"}
    except (anthropic.APIStatusError, anthropic.APIConnectionError) as e:
        return {"answer": "Tạm thời không tạo được câu trả lời.", "citations": [], "used_llm": False,
                "status": f"error: {type(e).__name__}"}
    log_usage(cfg, rc["llm_model"], resp.usage)
    if resp.stop_reason == "refusal":
        return {"answer": REFUSAL, "citations": [], "used_llm": True, "status": "refusal"}
    text, cites = parse_response(resp, res["hits"])
    status = "ok" if cites else "no_citation"
    if resp.stop_reason == "max_tokens":
        status += "+truncated"
    return {"answer": text, "citations": cites, "used_llm": True, "status": status, "top_score": res["top_score"]}


def main(argv=None):
    from mekong.rag.retrieve import Retriever
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("question")
    ap.add_argument("--province")
    ap.add_argument("--config", default=None)
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    out = answer(cfg, args.question, args.province, Retriever(cfg))
    print(out["answer"])
    for c in out["citations"]:
        print(f"  — “{c['cited_text'][:120]}” ({c['title']}, tr. {c['page']})")


if __name__ == "__main__":
    main()
```

**File mới `tests/test_rag.py`** (6 test, không cần mạng/torch):

```python
"""Test RAG không cần torch/mạng: encoder băm từ, client Claude giả."""
from types import SimpleNamespace

import numpy as np
import pytest

pytest.importorskip("rank_bm25")
from mekong.config import load_config  # noqa: E402
from mekong.rag.generate import REFUSAL, answer  # noqa: E402
from mekong.rag.ingest import chunk_document, clean_pages  # noqa: E402
from mekong.rag.retrieve import Retriever, rrf  # noqa: E402

CFG = load_config()
CFG["rag"]["rerank"] = False


def hash_encoder(texts, dim=256):
    out = np.zeros((len(texts), dim), dtype=np.float32)
    for i, t in enumerate(texts):
        for w in t.lower().split():
            out[i, hash(w) % dim] += 1
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)


DOCS = [("D1", ["BT", "TV"], "Sầu riêng bị hại khi tưới nước có độ mặn trên 0,5 g/l, cần trữ nước ngọt."),
        ("D2", ["DBSCL"], "Lúa Đông Xuân nên xuống giống sớm để né mặn cuối vụ ở vùng ven biển."),
        ("D3", ["CM"], "Ao nuôi tôm nước lợ cần giữ độ mặn 5 đến 25 phần nghìn."),
        ("D4", ["AG"], "Rau màu cần che phủ luống và tưới nhỏ giọt khi nắng hạn kéo dài.")]


@pytest.fixture(scope="module")
def ret():
    chunks = [{"id": f"{d}#0", "doc_id": d, "title": d, "heading": "", "text": t, "page": 1, "provinces": p,
               "status": "active", "effective_date": "2024-01-01", "url": ""} for d, p, t in DOCS]
    return Retriever(CFG, encoder=hash_encoder, reranker=None, chunks=chunks,
                     embeddings=hash_encoder([f"{c['title']}\n\n{c['text']}" for c in chunks]))


def test_rrf_prefers_agreement():
    s = rrf([[1, 2, 3], [2, 1, 3]])
    assert s[1] == s[2] > s[3]


def test_clean_and_chunk_structure():
    pages = ["Điều 1. Phạm vi\n" + "lúa " * 200 + "\n12", "Điều 2. Biện pháp\n" + "mặn " * 300]
    chunks = chunk_document(clean_pages(pages), target=350, max_words=500, overlap=60)
    assert all(len(c["text"].split()) <= 500 for c in chunks)
    assert chunks[0]["heading"].startswith("Điều 1") and chunks[-1]["heading"].startswith("Điều 2")
    assert "12" not in chunks[0]["text"].split()          # số trang đứng riêng đã bị bỏ


def test_search_finds_relevant_doc(ret):
    res = ret.search("tưới sầu riêng độ mặn", province="BT")
    assert res["hits"][0]["doc_id"] == "D1"


def test_province_filter_relaxes_when_few_chunks(ret):
    assert ret.search("tôm nước lợ", province="CM")["relaxed_province"]   # CM chỉ có 1 đoạn + 1 cấp vùng < 3


def test_refuses_without_llm_when_score_low(ret):
    cfg = {**CFG, "rag": {**CFG["rag"], "min_score": 0.99}}
    out = answer(cfg, "giá lúa ST25 hôm nay", None, ret, client=object())
    assert out == {**out, "answer": REFUSAL, "used_llm": False}


def test_answer_parses_citations(ret, tmp_path, monkeypatch):
    block = SimpleNamespace(type="text", text="Trữ nước ngọt trước khi tưới.",
                            citations=[SimpleNamespace(cited_text="cần trữ nước ngọt", document_index=0)])
    resp = SimpleNamespace(content=[block], stop_reason="end_turn",
                           usage=SimpleNamespace(input_tokens=1000, output_tokens=100))
    client = SimpleNamespace(beta=SimpleNamespace(messages=SimpleNamespace(create=lambda **kw: resp)))
    monkeypatch.setattr("mekong.rag.generate.usage_path", lambda cfg: tmp_path / "usage.csv")
    cfg = {**CFG, "rag": {**CFG["rag"], "min_score": 0.0}}
    out = answer(cfg, "tưới sầu riêng độ mặn", "BT", ret, client=client)
    assert out["used_llm"] and out["citations"][0]["cited_text"] == "cần trữ nước ngọt"
    assert (tmp_path / "usage.csv").read_text().count("\n") == 2
```

## 3.6. Sinh trước giải thích cho trang Khuyến nghị (14/11)

Trang Khuyến nghị **chỉ đọc** kết quả đã sinh trong job tháng; chỉ khung chat hỏi tự do mới gọi LLM thời gian thực. Chi phí mỗi tháng ≤ 13 trạm × số luật kích hoạt lời gọi (`effort = low`).

**File mới `src/mekong/rag/pregenerate.py`:**

```python
"""Sinh trước lời giải thích cho mọi (trạm, hành động) của tháng phát hành -> trang Khuyến nghị chỉ ĐỌC.

Chạy:  python -m mekong.rag.pregenerate --month 2026-10 [--no-llm]
Đầu ra: data/processed/advice_<YYYY-MM>.json  {"<trạm>:<rule_id>": {answer, citations, used_llm, status}}
Mỗi rule_id chỉ gọi LLM một lần cho mỗi tỉnh (cùng câu truy vấn), nên chi phí ≤ 13 × số luật kích hoạt.
"""
import argparse
import json

from mekong.config import get_path, load_config, setup_logging
from mekong.rag.generate import REFUSAL, answer
from mekong.rag.retrieve import Retriever
from mekong.services.recommend import recommend_station


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--month", required=True)
    ap.add_argument("--no-llm", action="store_true", help="chỉ ghi đoạn truy hồi tốt nhất, không gọi Claude")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    log = setup_logging("pregenerate", cfg)
    ret, out = Retriever(cfg), {}
    for st in (s["id"] for s in cfg["stations"]):
        for a in recommend_station(cfg, st, args.month)["actions"]:
            if a["rule_id"] == "none":
                continue
            if args.no_llm:
                res = ret.search(a["query"], st)
                ok = res["hits"] and res["top_score"] >= cfg["rag"]["min_score"]
                out[f"{st}:{a['rule_id']}"] = {
                    "answer": res["hits"][0]["text"][:600] if ok else REFUSAL, "used_llm": False,
                    "status": "retrieved" if ok else "no_document",
                    "citations": [{"title": h["title"], "source": h.get("url") or h["doc_id"], "page": h["page"],
                                   "cited_text": h["text"][:300]} for h in res["hits"][:1]] if ok else []}
            else:
                out[f"{st}:{a['rule_id']}"] = answer(cfg, f"{a['title']}. {a['query']}", st, ret)
    path = get_path(cfg, "processed") / f"advice_{args.month}.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    n_ref = sum(v["status"] == "no_document" for v in out.values())
    log.info("đã ghi %s: %d giải thích, %d luật chưa có tài liệu", path, len(out), n_ref)


if __name__ == "__main__":
    main()
```

**Lệnh:** `make pregenerate MONTH=2026-10` (thử trước bằng `--no-llm`).

## 3.7. Đánh giá RAG (14–15/11)

**Bộ câu hỏi `data/knowledge/eval_questions.csv`** (soạn **từ kho thực có**, trước khi chỉnh hệ thống):

| Thành phần | Số câu | `split` | Ghi chú |
|---|---|---|---|
| Trong kho, dùng để chỉnh | 20 | `tune` | chọn `min_score`, quyết định bật/tắt reranker |
| Trong kho, chỉ để chấm | 20 | `test` | ≥ 10 câu do người ngoài nhóm soạn, không cho xem kho |
| Ngoài kho | 5 (khuyến khích 10) | `test` | giá nông sản, thời tiết hôm nay, chính trị, y tế… |

Cột: `qid,question,province,gold_doc_ids,in_corpus,split,reference_answer` (`gold_doc_ids` phân tách `|`). Phân bố: mặn ≥ 9, hạn ≥ 6, thời vụ ≥ 4, nước sinh hoạt ≥ 3, cây/con cụ thể ≥ 4.

**Thuật toán (`rag/evaluate.py`):** Hit@5 (có ≥ 1 `gold_doc_id` trong top-5), MRR, tỉ lệ có trích dẫn, từ chối đúng (`status = no_document`); xuất `rag_manual_grading.csv` để **2 người chấm độc lập** cột `correct_citation` (đoạn trích có thật trong tài liệu và đúng ý), tính tỉ lệ và Cohen's κ. `--tune` đề xuất `min_score` tách tốt nhất câu trong/ngoài kho trên 20 câu `tune`.

**File mới `src/mekong/rag/evaluate.py`:**

```python
"""Đánh giá RAG (FLOW 7.3): Hit@5, MRR, tỉ lệ có trích dẫn, từ chối đúng; xuất bảng chấm tay.

Chạy:  python -m mekong.rag.evaluate --no-llm     chỉ đo truy hồi (không tốn tiền, dùng khi chỉnh)
       python -m mekong.rag.evaluate              đo đủ, gọi Claude cho câu trong kho
       python -m mekong.rag.evaluate --tune       chỉ dùng 20 câu đầu (split=tune) để chọn min_score
Đầu vào: data/knowledge/eval_questions.csv  qid, question, province, gold_doc_ids, in_corpus, split, reference_answer
         split = tune (20 câu đầu, được dùng để chỉnh) | test (chỉ để chấm)
Đầu ra:  reports/week6_rag_eval.csv, reports/rag_manual_grading.csv (2 người chấm cột correct_citation)
"""
import argparse

import numpy as np
import pandas as pd

from mekong.config import get_path, load_config
from mekong.rag.corpus_status import split_list
from mekong.rag.generate import answer
from mekong.rag.retrieve import Retriever


def rank_of_gold(hits, gold):
    for r, h in enumerate(hits, start=1):
        if h["doc_id"] in gold:
            return r
    return None


def suggest_min_score(df):
    """Ngưỡng tách tốt nhất giữa top_score câu trong kho và câu ngoài kho (trên split=tune)."""
    inc, out = df.loc[df["in_corpus"] == 1, "top_score"], df.loc[df["in_corpus"] == 0, "top_score"]
    grid = np.unique(np.round(df["top_score"], 3))
    acc = [((inc >= t).mean() + (out < t).mean()) / 2 for t in grid]
    return float(grid[int(np.argmax(acc))]) if len(grid) else None


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--no-llm", action="store_true")
    ap.add_argument("--tune", action="store_true")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    q = pd.read_csv(get_path(cfg, "knowledge") / "eval_questions.csv", dtype={"province": str}).fillna("")
    q = q[q["split"] == "tune"] if args.tune else q
    ret, rows = Retriever(cfg), []
    for r in q.itertuples():
        res = ret.search(r.question, r.province or None)
        rank = rank_of_gold(res["hits"], set(split_list(r.gold_doc_ids)))
        row = {"qid": r.qid, "split": r.split, "in_corpus": int(r.in_corpus), "top_score": res["top_score"],
               "hit5": int(rank is not None), "rr": 1 / rank if rank else 0.0}
        if args.no_llm:
            row["status"] = "no_document" if res["top_score"] < cfg["rag"]["min_score"] else "retrieved"
        else:
            out = answer(cfg, r.question, r.province or None, ret)
            row.update(status=out["status"], has_citation=int(bool(out["citations"])), answer=out["answer"],
                       cited_text=" || ".join(c["cited_text"] for c in out["citations"]))
        rows.append(row)
    df = pd.DataFrame(rows)
    inc, out = df[df["in_corpus"] == 1], df[df["in_corpus"] == 0]
    summary = {"hit_at_5": inc["hit5"].mean(), "mrr": inc["rr"].mean(),
               "refusal_correct": f"{(out['status'] == 'no_document').sum()}/{len(out)}"}
    if "has_citation" in df:
        summary["citation_rate"] = inc["has_citation"].mean()
        grading = inc[["qid", "answer", "cited_text"]].merge(q[["qid", "question", "reference_answer"]], on="qid")
        grading.assign(correct_citation_A="", correct_citation_B="").to_csv(
            get_path(cfg, "reports") / "rag_manual_grading.csv", index=False)
    if args.tune:
        summary["suggested_min_score"] = suggest_min_score(df)
    else:
        df.drop(columns=[c for c in ("answer", "cited_text") if c in df]).to_csv(
            get_path(cfg, "reports", mkdir=True) / "week6_rag_eval.csv", index=False)
    for k, v in summary.items():
        print(f"{k:20s} {v}")
    print("Ngưỡng: Hit@5 ≥ 0,80; có trích dẫn ≥ 0,90; từ chối đúng ≥ 4/5 (FLOW 7.3)")


if __name__ == "__main__":
    main()
```

**Lệnh:**

```bash
make rag-eval ARGS="--tune --no-llm"   # chọn min_score, ghi vào config, commit -> KHÓA
make rag-eval ARGS="--no-llm"          # Hit@5, MRR trên cả bộ, không tốn tiền
make rag-eval                          # gọi Claude, xuất bảng chấm tay
```

**Ngưỡng (FLOW 7.3):** Hit@5 ≥ 0,80; có trích dẫn ≥ 0,90; trích dẫn đúng ≥ 0,90; từ chối đúng ≥ 4/5.

**Nếu Hit@5 < 0,80**, làm lần lượt, dừng khi đạt: (1) thêm tài liệu cho chủ đề kém; (2) kích thước đoạn 250–450 từ; (3) kiểm reranker đang bật; (4) thu hẹp phạm vi về các nhóm cây/con đã có tài liệu, ghi rõ trong báo cáo.

## 3.8. API FastAPI đọc CSV (15–16/11)

**Thiết kế:**

1. **Factory** `create_app(cfg)`: test tạo app với dữ liệu tổng hợp; chạy thật bằng `uvicorn mekong.api.main:create_app --factory`.
2. **`Store`** nạp mọi CSV/JSON **một lần** khi khởi động; `POST /admin/reload` (header `x-admin-token` = biến `ADMIN_TOKEN`) cho job tháng nạp lại. `frozen.check` chạy khi nạp: sai thì `/health` trả `degraded`.
3. **Endpoint** (hình dạng = `schemas.py` = `mock.js`):

| Endpoint | Bí danh FLOW 8.2 | Trả về |
|---|---|---|
| `GET /health` | — | `status`, `latest_month`, `months`, `model_version`, `frozen_ok` (UI dùng để lấy danh sách tháng) |
| `GET /stations` | — | 13 trạm + cây/con |
| `GET /history?station=&from=&to=` | `/history?station=` | chuỗi SPEI và biến khí hậu theo tháng |
| `GET /forecast?station=&month=` | `/forecast?month=&h=` (không `station` → 13 trạm) | 3 horizon: `q50, q10, q90, probs, cls, observed` |
| `GET /salinity-risk?month=` | `/salinity?month=&h=` | SRI, mức, 4 thành phần, ngưỡng |
| `GET /explain?station=&h=&month=` | như nhau | SHAP top-12 của đầu hồi quy |
| `GET /metrics` | như nhau | test: ma trận nhầm lẫn, recall, BA, CI, baseline, E1a–E1g |
| `GET /recommendations?station=&crop=&month=` | `/advice?province=&crop=&month=` | hành động (+ giải thích, trích dẫn) |
| `POST /chat` | — | truy hồi + Claude thời gian thực |

4. **Bảo vệ `/chat` (bắt buộc trước deploy):** giới hạn **20 yêu cầu/giờ/IP** (đọc `X-Forwarded-For` sau nginx) → 429; câu hỏi ≤ 300 ký tự → 422; CORS chỉ `ALLOWED_ORIGINS`; **ngân sách tháng** (`logs/llm_usage.csv` ≥ `monthly_budget_usd`) → trả thông báo, không gọi LLM; khóa API chỉ ở biến môi trường.

**Cài thêm:** `pip install "fastapi>=0.115" "uvicorn[standard]" httpx`

**File mới `src/mekong/api/main.py`:**

```python
"""FastAPI đọc kết quả đã tính sẵn (CSV/JSON), phục vụ website_ui (FLOW 8.2, 8.3 bước 1).

Chạy:  uvicorn mekong.api.main:create_app --factory --port 8000
Biến môi trường: ALLOWED_ORIGINS (phân tách bằng dấu phẩy), ANTHROPIC_API_KEY (chỉ cho /chat),
                 DATA_BACKEND=csv (mặc định) | db (Sprint 4, PostgreSQL)
Tên endpoint giữ như website_ui/src/api/index.js; thêm bí danh theo FLOW 8.2 (/salinity, /advice).
"""
import glob
import json
import os
import time
from collections import defaultdict, deque

import pandas as pd
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

from mekong.api.schemas import (ChatAnswer, ChatRequest, ExplainResponse, ForecastRow,
                                Health, MetricsResponse, RecommendationsResponse, SalinityResponse,
                                Station, forecast_rows_to_response)
from mekong.config import get_path, load_config

SRI_LABELS = {"flow": "Lưu lượng Tân Châu thấp", "drought": "Hạn tại chỗ (SPEI-3)",
              "wind": "Gió chướng", "tide": "Triều cường"}


class Store:
    """Mọi dữ liệu nạp MỘT lần khi khởi động; /admin/reload (job tháng) nạp lại."""

    def __init__(self, cfg):
        self.cfg = cfg
        self.reload()

    def reload(self):
        cfg, proc = self.cfg, get_path(self.cfg, "processed")
        from mekong.forecasting.frozen import check as frozen_check
        self.frozen_errors = frozen_check(cfg)
        files = sorted(glob.glob(str(proc / "forecast_*.csv")))
        self.forecast = pd.concat([pd.read_csv(f) for f in files], ignore_index=True) if files else pd.DataFrame()
        self.months = sorted(self.forecast["run_month"].unique()) if len(self.forecast) else []
        sal = proc / "salinity_risk.csv"
        self.salinity = pd.read_csv(sal) if sal.exists() else pd.DataFrame()
        full = proc / "dataset_monthly_full.csv"
        self.history = pd.read_csv(full) if full.exists() else pd.DataFrame()
        if len(self.history):
            self.history["month"] = self.history["date"].str[:7]
        if os.environ.get("DATA_BACKEND") == "db":           # cùng hình dạng bảng, đọc từ PostgreSQL
            from mekong.storage import db
            eng = db.engine()
            self.forecast, self.salinity = db.read(eng, "forecasts"), db.read(eng, "salinity_risk")
            self.history = db.read(eng, "monthly_features").rename(
                columns={"q_tc_anom": "q_TC_anom", "q_kr_anom": "q_KR_anom"})
            self.months = sorted(self.forecast["run_month"].unique()) if len(self.forecast) else []
        md = get_path(cfg, "models")
        th = md / "sri_thresholds.json"
        self.sri_th = json.loads(th.read_text()) if th.exists() else {"p60": 0.0, "p85": 0.0}
        res = get_path(cfg, "reports") / "week4_test_results.json"
        self.test_results = json.loads(res.read_text(encoding="utf-8")) if res.exists() else None
        self.retriever = None            # nạp lười ở lần /chat đầu tiên nếu chưa nạp lúc khởi động


def latest(store, month):
    if month:
        return month
    if not store.months:
        raise HTTPException(503, "chưa có forecast_*.csv")
    return store.months[-1]


def rate_limiter(limit_per_hour):
    hits = defaultdict(deque)

    def dep(request: Request):
        ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0]
        now, q = time.time(), hits[ip]
        while q and now - q[0] > 3600:
            q.popleft()
        if len(q) >= limit_per_hour:
            raise HTTPException(429, "Vượt giới hạn câu hỏi mỗi giờ")
        q.append(now)
    return dep


def create_app(cfg=None):
    cfg = cfg or load_config()
    store = Store(cfg)
    wc = cfg["web_api"]
    app = FastAPI(title="MekoDrought API")
    origins = [o for o in os.environ.get("ALLOWED_ORIGINS", ",".join(wc["allowed_origins"])).split(",") if o]
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["*"])
    stations = {s["id"]: s for s in cfg["stations"]}

    def check_station(station):
        if station not in stations:
            raise HTTPException(404, f"không có trạm {station}")
        return station

    @app.get("/health", response_model=Health)
    def health():
        return Health(status="ok" if not store.frozen_errors and store.months else "degraded",
                      latest_month=store.months[-1] if store.months else None, months=store.months,
                      model_version=cfg["forecasting"]["model_version"], frozen_ok=not store.frozen_errors)

    @app.get("/stations", response_model=list[Station])
    def get_stations():
        from mekong.services.recommend import load_agri
        prov = load_agri(cfg)["provinces"]
        return [Station(id=s["id"], name=s["province"], province2025=s["province_2025"], lat=s["lat"],
                        lon=s["lon"], coastal=int(s["zone"] == "coastal"), crops=prov.get(s["id"], []))
                for s in cfg["stations"]]

    @app.get("/history")
    def history(station: str, start: str = Query("1991-01", alias="from"), to: str | None = None):
        check_station(station)
        h = store.history[(store.history["station"] == station) & (store.history["month"] >= start)]
        if to:
            h = h[h["month"] <= to]
        cols = ["spei1", "spei3", "spei6", "spei12", "precip_sum", "et0_sum", "D", "tmax_mean", "sm_0_7",
                "easterly_wind", "q_TC_anom", "q_KR_anom", "oni", "dmi", "tide_amp_max"]
        out = {"station": station, "months": h["month"].tolist()}
        out.update({c: h[c].round(3).astype(object).where(h[c].notna(), None).tolist() for c in cols})
        return out

    def forecast_one(station, month):
        rows = store.forecast[(store.forecast["station"] == station) & (store.forecast["run_month"] == month)]
        if len(rows) != 3:
            raise HTTPException(404, f"không có dự báo {station} {month}")
        obs = store.history[store.history["station"] == station].set_index("month")["spei3"].dropna().to_dict()
        recs = [ForecastRow(**{k: r[k] for k in ForecastRow.model_fields}) for r in rows.to_dict("records")]
        return forecast_rows_to_response(recs, obs)

    @app.get("/forecast")
    def forecast(station: str | None = None, month: str | None = None, h: int | None = None):
        month = latest(store, month)
        if station:
            return forecast_one(check_station(station), month)
        out = [forecast_one(s, month).model_dump() for s in stations]   # FLOW 8.2: 13 trạm một lần gọi
        if h:
            for o in out:
                o["horizons"] = [x for x in o["horizons"] if x["h"] == h]
        return out

    @app.get("/salinity-risk", response_model=SalinityResponse)
    @app.get("/salinity", response_model=SalinityResponse)
    def salinity(month: str | None = None, h: int | None = None):
        month = latest(store, month)
        s = store.salinity[store.salinity["run_month"] == month]
        if h:
            s = s[s["horizon"] == h]
        items = [{"station": st, "horizons": [
            {"h": int(r.horizon), "target": r.target_month, "sri": r.sri, "factor": r.factor, "dry": bool(r.dry),
             "level": r.level, "parts": {"flow": r.flow, "drought": r.drought, "wind": r.wind, "tide": r.tide}}
            for r in g.sort_values("horizon").itertuples()]} for st, g in s.groupby("station")]
        return SalinityResponse(month=month, labels=SRI_LABELS, items=items,
                                thresholds={"p60": store.sri_th["p60"], "p85": store.sri_th["p85"]})

    @app.get("/explain", response_model=ExplainResponse)
    def explain(station: str, h: int = 1, month: str | None = None):
        from mekong.forecasting.explain import explain_rows
        from mekong.forecasting.predict import month_rows
        from mekong.forecasting.preprocess import select_features
        month, station = latest(store, month), check_station(station)
        rows, _ = month_rows(cfg, month, allow_fallback=True)
        X = select_features(rows[rows["station"] == station], cfg["forecasting"])
        base, sv = explain_rows(cfg, h, X)
        v = sv.iloc[0].sort_values(key=abs, ascending=False).head(12)
        raw = X.iloc[0]
        return ExplainResponse(station=station, h=h, month=month, base=base, prediction=base + float(sv.iloc[0].sum()),
                               values=[{"feature": f, "label": f, "shap": float(x),
                                        "raw": float(raw[f]) if f in raw else None} for f, x in v.items()])

    @app.get("/metrics", response_model=MetricsResponse)
    def metrics():
        r = store.test_results
        if r is None:
            raise HTTPException(503, "chưa chạy test (week4_test_results.json)")
        hs = [r[f"h{h}"] for h in (1, 2, 3)]
        return MetricsResponse(
            split="test 2022-01 → 2025-09", classes=["Hạn", "Bình thường", "Ẩm"], target=0.6,
            horizons=[{"h": i + 1, "confusion": x["model"]["confusion"], "recall": x["model"]["recall_per_class"],
                       "balanced_accuracy": x["model"]["balanced_accuracy"],
                       "ci95": {k: list(v) for k, v in x["ci95"].items()}} for i, x in enumerate(hs)],
            baselines=[{"model": b, "ba": [x["baselines"][b]["balanced_accuracy"] for x in hs]}
                       for b in hs[0]["baselines"]],
            criteria=r.get("criteria", []))

    @app.get("/recommendations", response_model=RecommendationsResponse)
    @app.get("/advice", response_model=RecommendationsResponse)
    def recommendations(station: str | None = None, province: str | None = None, crop: str | None = None,
                        month: str | None = None):
        from mekong.services.recommend import recommend_station, recommend_unit
        month = latest(store, month)
        if province and not station:       # FLOW 8.2: ?province= là tên tỉnh/thành 2025
            members = [s for s, v in stations.items() if v["province_2025"] == province]
            if not members:
                raise HTTPException(404, f"không có tỉnh/thành {province}")
            return recommend_unit(cfg, members, month, crop)
        return recommend_station(cfg, check_station(station), month, crop)

    @app.post("/chat", response_model=ChatAnswer, dependencies=[Depends(rate_limiter(wc["chat_per_hour"]))])
    def chat(req: ChatRequest):
        from mekong.rag.generate import answer, month_spend
        check_station(req.station)
        if month_spend(cfg) >= cfg["rag"]["monthly_budget_usd"]:
            return ChatAnswer(answer="Tạm hết hạn mức hỏi đáp tháng này. Xem mục Khuyến nghị.", used_llm=False)
        if store.retriever is None:
            from mekong.rag.retrieve import Retriever
            store.retriever = Retriever(cfg)
        out = answer(cfg, req.message, req.station, store.retriever)
        return ChatAnswer(answer=out["answer"], used_llm=out["used_llm"],
                          sources=[{"title": c["title"], "source": c["source"], "page": c["page"],
                                    "cited_text": c["cited_text"]} for c in out["citations"]])

    @app.post("/admin/reload")
    def reload(x_admin_token: str = Header(default="")):
        if not os.environ.get("ADMIN_TOKEN") or x_admin_token != os.environ["ADMIN_TOKEN"]:
            raise HTTPException(403, "sai ADMIN_TOKEN")
        store.reload()
        return {"months": store.months}

    app.state.store = store
    return app
```

**File mới `tests/test_api.py`** (6 test: hình dạng, bí danh, gộp tỉnh, 404, 422/429, CORS):

```python
"""Test API trên dữ liệu tổng hợp nhỏ (không cần mô hình, không gọi LLM)."""
import copy
import json
import shutil

import pandas as pd
import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")
from fastapi.testclient import TestClient  # noqa: E402

from mekong.config import get_path, load_config  # noqa: E402

BASE = load_config()


@pytest.fixture()
def client(tmp_path, monkeypatch):
    cfg = copy.deepcopy(BASE)
    for k in ("processed", "models", "reports", "logs", "knowledge"):
        cfg["paths"][k] = str(tmp_path / k)
        (tmp_path / k).mkdir()
    cfg["paths"]["external"] = str(tmp_path / "external")
    shutil.copytree(get_path(BASE, "external"), tmp_path / "external",
                    ignore=shutil.ignore_patterns("*.csv", "*.txt", "*.data"))
    ids = [s["id"] for s in cfg["stations"]]
    rows = [dict(run_month="2026-10", station=s, horizon=h, target_month=f"{2026 + (10 + h > 12)}-{(10 + h - 1) % 12 + 1:02d}",
                 spei_pred=-1.2, q10=-2.0, q90=-0.3, p_drought=0.6, p_normal=0.3, p_wet=0.1, cls=0,
                 model_version="model-v1", data_note="") for s in ids for h in (1, 2, 3)]
    pd.DataFrame(rows).to_csv(tmp_path / "processed" / "forecast_2026-10.csv", index=False)
    sal = [dict(run_month="2026-10", station=s, horizon=h, target_month=r["target_month"], sri=1.2, flow=0.4,
                drought=0.4, wind=0.3, tide=0.1, factor=1.0, dry=h > 1, level="high" if h > 1 else "low")
           for r in rows for s, h in [(r["station"], r["horizon"])]]
    pd.DataFrame(sal).to_csv(tmp_path / "processed" / "salinity_risk.csv", index=False)
    pd.DataFrame({"date": ["2026-10-01"] * 13, "station": ids, "spei3": -1.0}).reindex(
        columns=["date", "station", "spei1", "spei3", "spei6", "spei12", "precip_sum", "et0_sum", "D",
                 "tmax_mean", "sm_0_7", "easterly_wind", "q_TC_anom", "q_KR_anom", "oni", "dmi",
                 "tide_amp_max"]).to_csv(tmp_path / "processed" / "dataset_monthly_full.csv", index=False)
    (tmp_path / "models" / "sri_thresholds.json").write_text(json.dumps({"p60": 0.5, "p85": 1.0}))
    monkeypatch.setattr("mekong.rag.generate.answer", lambda cfg, q, st, ret: {
        "answer": "ok", "citations": [], "used_llm": False, "status": "no_document"})
    monkeypatch.setattr("mekong.rag.retrieve.Retriever", lambda cfg: object())
    from mekong.api.main import create_app
    return TestClient(create_app(cfg))


def test_health_and_forecast_shape(client):
    h = client.get("/health").json()
    assert h["latest_month"] == "2026-10" and not h["frozen_ok"] and h["status"] == "degraded"
    f = client.get("/forecast", params={"station": "BT"}).json()
    assert [x["h"] for x in f["horizons"]] == [1, 2, 3] and f["horizons"][0]["probs"]["drought"] == 0.6
    assert len(client.get("/forecast", params={"h": 1}).json()) == 13


def test_salinity_and_alias(client):
    a = client.get("/salinity-risk").json()
    assert client.get("/salinity").json() == a and len(a["items"]) == 13 and a["thresholds"]["p85"] == 1.0


def test_recommendations_station_and_province(client):
    r = client.get("/recommendations", params={"station": "BT"}).json()
    assert r["actions"] and all(1 <= a["priority"] <= 3 for a in r["actions"])
    u = client.get("/advice", params={"province": "Vinh Long"}).json()
    assert any(len(a["stations"]) > 1 for a in u["actions"])     # gộp BT, TV, VL


def test_unknown_station_404(client):
    assert client.get("/forecast", params={"station": "XX"}).status_code == 404


def test_chat_limits(client):
    """Câu > 300 ký tự -> 422; quá 20 yêu cầu/giờ/IP -> 429 (mọi yêu cầu, kể cả 422, đều bị tính)."""
    codes = [client.post("/chat", json={"message": "hỏi", "station": "BT"}).status_code for _ in range(19)]
    assert codes == [200] * 19
    assert client.post("/chat", json={"message": "x" * 301, "station": "BT"}).status_code == 422
    assert client.post("/chat", json={"message": "hỏi", "station": "BT"}).status_code == 429


def test_cors_only_allowed_origin(client):
    ok = client.get("/health", headers={"Origin": "http://localhost:5173"})
    bad = client.get("/health", headers={"Origin": "https://evil.example"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in bad.headers
```

**Lệnh:**

```bash
make api                     # uvicorn ... --factory --reload --port 8000
curl -s localhost:8000/health | python -m json.tool
curl -s "localhost:8000/advice?province=Vinh%20Long" | python -m json.tool | head -40
```

# 4. Nghiệm thu Sprint 3

| # | Hạng mục | Cách kiểm | Đạt khi |
|---|----------|-----------|---------|
| N1 | **Dự báo live 2026-10** | `forecast_2026-10.csv` + tag `live-2026-10` đã push | 39 dòng, commit trước khi có đáp án |
| N2 | SRI + C4 (nếu còn nợ) | `salinity_risk.csv`, `--check-c4` | ≥ 24/30 |
| N3 | Bộ luật | `test_recommend.py` | ≥ 12 luật, 100% pass |
| N4 | Kho tài liệu | `corpus_status` | **≥ 60** (FLOW), phủ 13 tỉnh hoặc có tài liệu cấp vùng, 6 nhóm cây/con |
| N5 | Chỉ mục | log `make ingest` | mọi tài liệu có đoạn; không đoạn > 600 từ |
| N6 | Truy hồi | `week6_rag_eval.csv` | **Hit@5 ≥ 0,80** |
| N7 | Trích dẫn | chấm tay 2 người | có trích dẫn ≥ 0,90; đúng ≥ 0,90 |
| N8 | Từ chối | câu ngoài kho | ≥ 4/5 |
| N9 | API | `test_api.py` | pass |
| N10 | Bảo vệ `/chat` | 422/429/CORS trong test | pass |
| N11 | Sinh trước | `advice_2026-10.json` | có cho mọi (trạm, luật kích hoạt) |
| N12 | Số test | `make test` | ≥ 65 pass (bản sao: 69 pass, 1 skip) |

**Must để sang Sprint 4:** N1, N3, N9, N10; N4 + N6 (chưa đạt thì sang Sprint 4 với phạm vi RAG thu hẹp, ghi rõ).

```text
[ ] make check-model OK          [ ] make test pass
[ ] N1–N12 đạt, hoặc ghi phương án dự phòng
[ ] Tài liệu RAG: … / 60          [ ] Nhãn mặn: … / 100       [ ] Chi phí LLM tháng: … USD
[ ] docs/sprint3_report.md        [ ] merge vào main
```

# 5. Phần nâng cao (có hộp thời gian)

| Nâng cao | Hộp thời gian | Cách làm | Giữ lại khi |
|----------|---------------|----------|-------------|
| Bảng nhất quán luật ↔ tài liệu | 2 giờ | với mỗi luật, `Retriever.search(rule.query)`; luật có `top_score < min_score` thì thêm tài liệu hoặc ghi "chưa có khuyến cáo" | có bảng cho báo cáo |
| Cache câu hỏi lặp | 1 giờ | khóa = câu hỏi chữ thường bỏ dấu câu + trạm; lưu 24 giờ | giảm chi phí |
| Tỉ lệ "có trích dẫn nhưng sai nội dung" | 1 giờ | chấm tay thêm 10 câu | có số cho phần hạn chế |
| Hồi quy SRI → ‰ | 2 giờ | khi ≥ 60 nhãn: hồi quy max ‰ theo SRI, dùng ngưỡng cây trực tiếp trong luật | sai số chấp nhận được trên 2024 |

# 6. Rủi ro Sprint 3 và cầu dao

| Rủi ro | Dấu hiệu | Hành động |
|--------|----------|-----------|
| Thiếu tài liệu | < 30 vào 12/11 | Giữ 6 nhóm cây/con chính; bộ câu hỏi bám kho thực có; ghi phạm vi |
| Hit@5 < 0,80 | 15/11 | Mục 3.7; không kéo quá 1 ngày sang Sprint 4 |
| RAM không đủ cho bge-m3 + reranker | máy treo | `rag.rerank: false` trước; vẫn thiếu thì `multilingual-e5-base`; ghi vào báo cáo |
| Lỗi 429 / chi phí Claude | `llm_usage.csv` | `--no-llm` khi chỉnh; `effort = low`; chỉ gọi khi truy hồi đạt ngưỡng; ngân sách tháng |
| Thiếu DMI/ONI tháng mới | `predict` báo thiếu | `--allow-lag-fallback`, ghi `data_note` |
| Trễ | 14/11 API chưa chạy | API tối thiểu: `/health`, `/forecast`, `/salinity`, `/recommendations`; `/chat` làm cuối |

# 7. Bàn giao sang Sprint 4

- API chạy local, có test, có bảo vệ `/chat`; `create_app` factory.
- `forecast_2026-10.csv`, `salinity_risk.csv`, `advice_2026-10.json`, chỉ mục RAG.
- `week6_rag_eval.csv`, `rag_manual_grading.csv` đã chấm, `rules.yaml`.
