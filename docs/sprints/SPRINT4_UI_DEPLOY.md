---
title: "SPRINT 4: Nối giao diện, PostgreSQL, Docker, deploy HTTPS và nghiệm thu"
subtitle: "17/11/2026 – 23/11/2026 · Nhánh week6-deploy · Khối 11–15 của FLOW_DU_AN.md · bản có code, cập nhật 29/10/2026"
---

# 0. Vị trí và cách đọc

| Sprint | Ngày | Khối FLOW | Trạng thái |
|--------|------|-----------|-----------|
| 1 | 27/10 – 02/11 | 1–6 | Xong |
| 2 | 03/11 – 09/11 | 7–8 | Xong |
| 3 | 10/11 – 16/11 | 9–10, 12, dự báo live | Xong |
| **4** (file này) | 17/11 – 23/11 | 11 DB, 13 Web, 14 vận hành, 15 nghiệm thu | |

**Điều kiện bắt đầu:** API local có test; `forecast_2026-10.csv`, `salinity_risk.csv`, `advice_2026-10.json`, `week4_test_results.json`, `week6_rag_eval.csv`.

**Nguyên tắc sprint cuối:** không thêm tính năng mới; mọi việc phục vụ một URL công khai chạy ổn định, kèm số liệu nghiệm thu thật.

**Đã kiểm trên bản sao:** sửa UI build được bằng Vite (`npm run build` thành công, `dist/` không còn chuỗi dữ liệu mẫu); `docker compose config` hợp lệ; `monthly.sh` qua `bash -n`; YAML CI hợp lệ. **Chưa chạy:** build image Docker, deploy VPS, PostgreSQL thật (cần máy chủ và mạng).

# 1. Đối chiếu với FLOW_DU_AN.md

| Yêu cầu FLOW | Hiện thực ở | Thay đổi so với sprint cũ |
|---|---|---|
| 8.1: docker compose **db (PostgreSQL 16 + pgvector)**, api, web (nginx) | `docker-compose.yml` 3 dịch vụ + Caddy | Sprint cũ bỏ DB → **thêm lại** theo FLOW 8.3 bước 2–3 |
| 8.1: bảng `monthly_features, forecasts, salinity_risk, chunks(vector)` | `storage/db.py` | Mới |
| 8.3 bước 2: DB khi API ổn định; trễ thì deploy bản CSV | `DATA_BACKEND=db|csv` (một biến môi trường) | Phương án lùi không cần sửa code |
| 8.3 bước 1: thay `mock.js` bằng API, giữ hình dạng dữ liệu | `website_ui/src/api/index.js` | `mock.js` chỉ nạp động khi `npm run dev` không có API |
| 8.3 bước 4: CI `make test` + build web mỗi push | `.github/workflows/ci.yml` | Như cũ, đủ file |
| 8.3 bước 5: VPS + Caddy HTTPS | `docker/Caddyfile` | Như cũ |
| 8.3 bước 6: bản đồ 13/6 tỉnh tô theo mức hạn và mặn, Hoàng Sa, Trường Sa, "tháng phát hành", 6 đồ thị từ đầu ra thật | UI-1…UI-4, mục 3.1 | Thêm nhãn tháng phát hành + phiên bản mô hình |
| 8.4: không còn mock; 3 luồng; `docker compose up` đủ 3 dịch vụ; URL HTTPS; job tháng ≥ 1 lần có log | Mục 4 | Kiểm "không mock" trên `dist/` (xem 3.1) |
| 5.1 tầng 4: holdout tiến **2025-10 → 2026-10** bằng mô hình đóng băng, phải nằm trong CI của tầng 3 | `forecasting/verify_forward.py` | Sprint cũ dừng ở 2026-06 |
| 5.3 bước 5: ERA5T sơ bộ, chấm lại tháng 2/2027 | cờ `preliminary_era5t` | Mới |
| 10: tuần 10–12 nghiệm thu, báo cáo cuối | Mục 3.8, 7 | — |

# 2. Lịch từng ngày

| Ngày | Việc chính | Cầu dao nếu trễ |
|------|-----------|-----------------|
| Thứ Ba 17/11 | UI nối API thật, sửa UI-1…UI-4 | Bỏ chat trong UI, giữ bản đồ + đồ thị |
| Thứ Tư 18/11 | Docker local: db + api + web | `DATA_BACKEND=csv`, bỏ db |
| **Thứ Năm 19/11** | **Deploy VPS + HTTPS** | Mốc **không được trượt** |
| Thứ Sáu 20/11 | Bảo mật, CI, cron job tháng | Bỏ CI, test chạy tay |
| Thứ Bảy 21/11 | Tầng 4 holdout tiến, scorecard | Giữ scorecard |
| Chủ Nhật 22/11 | Báo cáo cuối, video demo | |
| Thứ Hai 23/11 | Ngày đệm, tag `v1.0` | |

**Ngày 17/11:** xác nhận hạn deploy và hạn báo cáo thật với giảng viên (PT2.3).

# 3. Triển khai chi tiết

## 3.1. Nối UI với API và sửa 4 điểm (Thứ Ba 17/11)

**Chuẩn bị:**

```bash
make api                                            # terminal 1: API port 8000
cd website_ui && echo "VITE_API_URL=http://localhost:8000" > .env.local
npm ci && npm run dev                               # terminal 2
```

**Thiết kế lớp dữ liệu mới (`src/api/index.js`):**

1. Bản build luôn gọi API (`VITE_API_URL`, mặc định `/api` sau nginx). Chỉ `npm run dev` không có API mới dùng `mock.js`, và nạp **động** (`await import`) nên mock **không có trong `dist/`**.
2. Danh sách tháng và tháng mới nhất lấy từ `GET /health` bằng top-level `await` (cần `build.target: es2022` trong `vite.config.js`), nên `App.jsx` không phải đổi cách dùng `availableMonths`, `latestMonth`.
3. Giữ nguyên tên hàm `api.getForecast`, `getSalinityRisk`, ... → component không đổi (nhờ `schemas.py`).

**Bốn sửa đổi:**

| # | File | Thay đổi |
|---|------|----------|
| UI-1 | `MapView.jsx`, `aggregate.js` | Chế độ Hạn tô theo **lớp `cls`** (đã áp bias, 3 màu `CLASS_COLORS`), không theo thang McKee của `q50`; McKee chuyển vào tooltip. Đơn vị 6 tỉnh/thành lấy **lớp tệ nhất** (Hạn > Bình thường > Ẩm) |
| UI-2 | `aggregate.js` (`unitSalinity`) | SRI gộp bằng **max** thay trung bình, trả thêm `worstStation`; chú thích bản đồ ghi rõ cách gộp |
| UI-3 | `App.jsx`, `DetailPanel.jsx`, `AdvicePage.jsx` | "Xem khuyến nghị" của đơn vị gộp gọi `/recommendations?province=<tên 2025>`: backend chạy luật cho **mọi** trạm thành viên (Sprint 3, `recommend_unit`); thẻ hành động hiện "Áp dụng cho: …" |
| UI-4 | `api/index.js`, `vite.config.js`, `App.jsx` | Bỏ mock khỏi bản build; header hiện **"Phát hành <tháng> · model-v1"**; trích dẫn (`cited_text`, trang) hiện trong thẻ hành động và khung chat; 429 của `/chat` hiện thông báo thân thiện |

**File mới (thay toàn bộ) `website_ui/src/api/index.js`:**

```javascript
// Lớp truy cập dữ liệu của UI.
// Bản build (production) LUÔN gọi FastAPI qua VITE_API_URL (mặc định "/api" sau nginx).
// Chỉ khi chạy `npm run dev` mà không đặt VITE_API_URL mới dùng dữ liệu mẫu ./mock.js để dựng giao diện.
const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? null : "/api");
export const USING_MOCK = !API;

async function get(path, params = {}) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== null && v !== undefined));
  const res = await fetch(`${API}${path}?${qs}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

async function post(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 429) throw new Error("Bạn đã hỏi quá nhiều trong một giờ, vui lòng thử lại sau.");
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

// mock chỉ được nạp động trong chế độ dev -> không có trong dist/ (FLOW 8.4 "không còn mock")
const mock = USING_MOCK ? await import("./mock.js") : null;
const health = USING_MOCK ? null : await get("/health");

export const api = USING_MOCK
  ? mock
  : {
      getStations: () => get("/stations"),
      getForecast: (p) => get("/forecast", p),
      getHistory: (p) => get("/history", p),
      getSalinityRisk: (p) => get("/salinity-risk", p),
      getExplain: (p) => get("/explain", p),
      getMetrics: () => get("/metrics"),
      getRecommendations: (p) => get("/recommendations", p),
      chat: (body) => post("/chat", body),
    };

export const addMonths = (m, k) => {
  const [y, mo] = m.split("-").map(Number);
  const t = y * 12 + (mo - 1) + k;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};

// Tháng phát hành có dự báo thật (từ /health) và phiên bản mô hình hiển thị ở góc trang.
export const availableMonths = USING_MOCK ? mock.availableMonths : health.months;
export const latestMonth = USING_MOCK ? mock.latestMonth : health.latest_month;
export const modelVersion = USING_MOCK ? "mock" : health.model_version;
export const dataHealthy = USING_MOCK ? false : health.status === "ok";
```

**Toàn bộ thay đổi dạng diff** (áp bằng `git apply` từ gốc repo, hoặc sửa tay theo từng khối; đã build thử thành công):

```diff
--- a/website_ui/vite.config.js	2026-10-23 02:40:57
+++ b/website_ui/vite.config.js	2026-10-29 09:18:49
@@ -4,4 +4,5 @@
 export default defineConfig({
   plugins: [react()],
   server: { port: 5173 },
+  build: { target: "es2022" },   // cho phép top-level await trong src/api/index.js
 });
--- a/website_ui/src/api/index.js	2026-10-23 02:43:37
+++ b/website_ui/src/api/index.js	2026-10-29 09:18:34
@@ -1,9 +1,7 @@
 // Lớp truy cập dữ liệu của UI.
-// Không đặt VITE_API_URL -> dùng mock (src/api/mock.js).
-// Đặt VITE_API_URL=http://localhost:8000 trong .env.local -> gọi FastAPI (roadmap E2).
-import * as mock from "./mock.js";
-
-const API = import.meta.env.VITE_API_URL;
+// Bản build (production) LUÔN gọi FastAPI qua VITE_API_URL (mặc định "/api" sau nginx).
+// Chỉ khi chạy `npm run dev` mà không đặt VITE_API_URL mới dùng dữ liệu mẫu ./mock.js để dựng giao diện.
+const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? null : "/api");
 export const USING_MOCK = !API;
 
 async function get(path, params = {}) {
@@ -13,6 +11,21 @@
   return res.json();
 }
 
+async function post(path, body) {
+  const res = await fetch(`${API}${path}`, {
+    method: "POST",
+    headers: { "Content-Type": "application/json" },
+    body: JSON.stringify(body),
+  });
+  if (res.status === 429) throw new Error("Bạn đã hỏi quá nhiều trong một giờ, vui lòng thử lại sau.");
+  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
+  return res.json();
+}
+
+// mock chỉ được nạp động trong chế độ dev -> không có trong dist/ (FLOW 8.4 "không còn mock")
+const mock = USING_MOCK ? await import("./mock.js") : null;
+const health = USING_MOCK ? null : await get("/health");
+
 export const api = USING_MOCK
   ? mock
   : {
@@ -23,16 +36,17 @@
       getExplain: (p) => get("/explain", p),
       getMetrics: () => get("/metrics"),
       getRecommendations: (p) => get("/recommendations", p),
-      chat: async (body) => {
-        const res = await fetch(`${API}/chat`, {
-          method: "POST",
-          headers: { "Content-Type": "application/json" },
-          body: JSON.stringify(body),
-        });
-        if (!res.ok) throw new Error(`/chat: HTTP ${res.status}`);
-        return res.json();
-      },
+      chat: (body) => post("/chat", body),
     };
 
-// Danh sách tháng và tháng mới nhất lấy từ dữ liệu lịch sử đã xuất.
-export const { latestMonth, availableMonths, addMonths, SRI_THRESHOLDS } = mock;
+export const addMonths = (m, k) => {
+  const [y, mo] = m.split("-").map(Number);
+  const t = y * 12 + (mo - 1) + k;
+  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
+};
+
+// Tháng phát hành có dự báo thật (từ /health) và phiên bản mô hình hiển thị ở góc trang.
+export const availableMonths = USING_MOCK ? mock.availableMonths : health.months;
+export const latestMonth = USING_MOCK ? mock.latestMonth : health.latest_month;
+export const modelVersion = USING_MOCK ? "mock" : health.model_version;
+export const dataHealthy = USING_MOCK ? false : health.status === "ok";
--- a/website_ui/src/lib/aggregate.js	2026-10-23 02:44:30
+++ b/website_ui/src/lib/aggregate.js	2026-10-29 09:18:49
@@ -1,13 +1,18 @@
-// Gộp kết quả theo đơn vị hiển thị: 1 trạm (13 tỉnh cũ) hoặc trung bình các trạm (6 tỉnh mới).
+// Gộp kết quả theo đơn vị hiển thị: 1 trạm (13 tỉnh cũ) hoặc các trạm thành viên (6 tỉnh/thành 2025).
+// Hạn: số liệu là trung bình, nhưng LỚP là lớp tệ nhất (Hạn > Bình thường > Ẩm). Mặn: lấy MAX, kèm trạm gây ra.
 import { sriLevel } from "../api/sri.js";
 import { mean } from "./format.js";
 
+
 export function unitDrought(unit, forecasts, h) {
   const hs = unit.members.map((id) => forecasts[id]?.horizons[h - 1]).filter(Boolean);
   if (!hs.length) return null;
   const avg = (f) => mean(hs.map(f));
+  const SEVERITY = [2, 0, 1];   // thứ tự xấu dần theo mã lớp 0 Hạn, 1 BT, 2 Ẩm -> Hạn tệ nhất
+  const cls = hs.map((x) => x.cls).reduce((a, b) => (SEVERITY[b] < SEVERITY[a] ? b : a));
   return {
     target: hs[0].target,
+    cls,
     q50: avg((x) => x.q50),
     q10: avg((x) => x.q10),
     q90: avg((x) => x.q90),
@@ -24,8 +29,11 @@
     .map((id) => risk.items.find((x) => x.station === id)?.horizons[h - 1])
     .filter(Boolean);
   if (!rs.length) return null;
-  const parts = {};
-  for (const k of Object.keys(rs[0].parts)) parts[k] = mean(rs.map((r) => r.parts[k]));
-  const sri = mean(rs.map((r) => r.sri));
-  return { target: rs[0].target, sri, parts, dry: rs[0].dry, level: sriLevel(sri, rs[0].dry, risk.thresholds) };
+  // max thay cho trung bình: một tỉnh ven biển nguy cơ Cao không bị các trạm nội đồng "pha loãng"
+  let k = 0;
+  rs.forEach((r, i) => { if (r.sri > rs[k].sri) k = i; });
+  const worst = rs[k];
+  const ids = unit.members.filter((id) => risk.items.some((x) => x.station === id));
+  return { target: worst.target, sri: worst.sri, parts: worst.parts, dry: worst.dry, worstStation: ids[k],
+           level: worst.level ?? sriLevel(worst.sri, worst.dry, risk.thresholds) };
 }
--- a/website_ui/src/components/MapView.jsx	2026-10-26 23:14:10
+++ b/website_ui/src/components/MapView.jsx	2026-10-29 09:19:26
@@ -6,7 +6,7 @@
 import geo6 from "../data/geo_6.json";
 import { unitDrought, unitSalinity } from "../lib/aggregate.js";
 import {
-  LEVEL_COLORS, LEVEL_NAMES, SPEI_BINS, fmtMonth, fmtNum, fmtPct, speiBin,
+  CLASS_COLORS, CLASS_NAMES, LEVEL_COLORS, LEVEL_NAMES, fmtMonth, fmtNum, fmtPct, speiBin,
 } from "../lib/format.js";
 import { unitsFor } from "../lib/stations.js";
 
@@ -98,7 +98,7 @@
 
 function unitStyle(mode, d, s, selected) {
   let fill = LEVEL_COLORS.off;
-  if (mode === "drought" && d) fill = speiBin(d.q50).color;
+  if (mode === "drought" && d) fill = CLASS_COLORS[d.cls];
   if (mode === "salinity" && s) fill = s.dry ? LEVEL_COLORS[s.level] : LEVEL_COLORS.off;
   return {
     fillColor: fill,
@@ -110,7 +110,8 @@
 
 function tooltip(name, mode, d, s) {
   if (mode === "drought" && d)
-    return `<b>${name}</b><br/>SPEI-3 dự báo ${fmtMonth(d.target)}: <b>${fmtNum(d.q50)}</b>`
+    return `<b>${name}</b><br/>Dự báo ${fmtMonth(d.target)}: <b>${CLASS_NAMES[d.cls]}</b>`
+      + `<br/>SPEI-3 ${fmtNum(d.q50)} (${speiBin(d.q50).label})`
       + `<br/>P(Hạn) ${fmtPct(d.probs.drought)} · P(Ẩm) ${fmtPct(d.probs.wet)}`;
   if (mode === "salinity" && s)
     return `<b>${name}</b><br/>Nguy cơ mặn ${fmtMonth(s.target)}: `
@@ -184,15 +185,15 @@
 
       <div className="legend">
         {mode === "drought"
-          ? SPEI_BINS.map((b) => (
-              <span key={b.label}><i style={{ background: b.color }} />{b.label}</span>
+          ? CLASS_NAMES.map((n, i) => (
+              <span key={n}><i style={{ background: CLASS_COLORS[i] }} />{n}</span>
             ))
           : ["low", "medium", "high"].map((k) => (
               <span key={k}><i style={{ background: LEVEL_COLORS[k] }} />{LEVEL_NAMES[k]}</span>
             )).concat(<span key="off"><i style={{ background: LEVEL_COLORS.off }} />Ngoài mùa khô</span>)}
       </div>
       {level === "6" && (
-        <p className="note">Giá trị 6 tỉnh/thành = trung bình các trạm cùng <code>province_2025</code>.
+        <p className="note">Hạn: lớp tệ nhất trong các trạm cùng <code>province_2025</code>; mặn: SRI lớn nhất.
           Tây Ninh mới chỉ có trạm Long An cũ.</p>
       )}
     </div>
--- a/website_ui/src/components/DetailPanel.jsx	2026-10-23 02:49:58
+++ b/website_ui/src/components/DetailPanel.jsx	2026-10-29 09:19:07
@@ -118,7 +118,7 @@
         <span className="chip" style={{ borderColor: sal.dry ? LEVEL_COLORS[sal.level] : LEVEL_COLORS.off }}>
           Mặn: <b>{sal.dry ? LEVEL_NAMES[sal.level] : "ngoài mùa khô"}</b>
         </span>
-        <button className="primary" onClick={() => onAdvice(members[0])}>Xem khuyến nghị →</button>
+        <button className="primary" onClick={() => onAdvice(unit)}>Xem khuyến nghị →</button>
       </div>
 
       {mode === "drought" ? <>{drought}{salinity}</> : <>{salinity}{drought}</>}
--- a/website_ui/src/App.jsx	2026-10-26 22:57:01
+++ b/website_ui/src/App.jsx	2026-10-29 09:19:07
@@ -1,5 +1,5 @@
 import { useState } from "react";
-import { api, availableMonths, latestMonth } from "./api/index.js";
+import { api, availableMonths, dataHealthy, latestMonth, modelVersion } from "./api/index.js";
 import AdvicePage from "./components/AdvicePage.jsx";
 import DetailPanel from "./components/DetailPanel.jsx";
 import MapView from "./components/MapView.jsx";
@@ -62,7 +62,7 @@
   const [mode, setMode] = useState("drought");
   const [level, setLevel] = useState("13");
   const [selected, setSelected] = useState(null);
-  const [adviceStation, setAdviceStation] = useState("BT");
+  const [advice, setAdvice] = useState({ station: "BT", province: null });
 
   const { data } = useAsync(async () => {
     const [fcs, risk] = await Promise.all([
@@ -77,8 +77,9 @@
     setSelected(null);
   };
   const unit = selected && unitsFor(level).find((u) => u.id === selected);
-  const openAdvice = (id) => {
-    setAdviceStation(id);
+  const openAdvice = (u) => {
+    // đơn vị 6 tỉnh/thành có nhiều trạm -> hỏi theo tỉnh để backend gộp luật của MỌI trạm thành viên
+    setAdvice({ station: u.members[0], province: u.members.length > 1 ? u.name : null });
     setTab("advice");
   };
 
@@ -101,6 +102,9 @@
           ))}
         </nav>
         <IssuePicker issued={issued} setIssued={setIssued} />
+        <span className={`version ${dataHealthy ? "" : "warn"}`} title="Phiên bản mô hình đã đóng băng">
+          Phát hành {issued} · {modelVersion}
+        </span>
       </header>
 
       {tab === "map" && (
@@ -123,7 +127,8 @@
           )}
         </div>
       )}
-      {tab === "advice" && <AdvicePage station={adviceStation} setStation={setAdviceStation} issued={issued} />}
+      {tab === "advice" && <AdvicePage station={advice.station} province={advice.province}
+        setStation={(s) => setAdvice({ station: s, province: null })} issued={issued} />}
       {tab === "model" && <ModelPage />}
     </div>
   );
--- a/website_ui/src/components/AdvicePage.jsx	2026-10-23 02:46:01
+++ b/website_ui/src/components/AdvicePage.jsx	2026-10-29 09:19:07
@@ -16,6 +16,7 @@
         {a.crop && <span className="tag">{a.cropName}</span>}
       </div>
       <h4>{a.title}</h4>
+      {a.stations?.length > 1 && <p className="muted">Áp dụng cho: {a.stations.join(", ")}</p>}
       <p className="why"><b>Lý do kích hoạt:</b> {a.why}</p>
       <p className="explain">
         {a.explanation ?? <i>Phần giải thích có trích dẫn sẽ do RAG (D3–D4) sinh ra.</i>}
@@ -24,7 +25,9 @@
         <ol className="sources">
           {a.sources.map((s, i) => (
             <li key={i}>
-              <b>{s.title}</b> — <code>{s.source}</code>{s.note && <span className="muted"> ({s.note})</span>}
+              <b>{s.title}</b>{s.page && `, tr. ${s.page}`} — <code>{s.source}</code>
+              {s.note && <span className="muted"> ({s.note})</span>}
+              {s.cited_text && <blockquote><i>“{s.cited_text}”</i></blockquote>}
             </li>
           ))}
         </ol>
@@ -68,7 +71,10 @@
             <p>{m.text}</p>
             {m.sources?.length > 0 && (
               <ul className="sources">
-                {m.sources.map((s, k) => <li key={k}><code>{s.source}</code> — {s.title}</li>)}
+                {m.sources.map((s, k) => (
+                  <li key={k}><code>{s.source}</code> — {s.title}{s.page && `, tr. ${s.page}`}
+                    {s.cited_text && <><br /><i>“{s.cited_text}”</i></>}</li>
+                ))}
               </ul>
             )}
           </div>
@@ -85,12 +91,12 @@
   );
 }
 
-export default function AdvicePage({ station, setStation, issued }) {
+export default function AdvicePage({ station, province, setStation, issued }) {
   const [crop, setCrop] = useState(null);
   useEffect(() => setCrop(null), [station]);
   const { data, loading } = useAsync(
-    () => api.getRecommendations({ station, month: issued, crop }),
-    [station, issued, crop],
+    () => api.getRecommendations(province ? { province, month: issued, crop } : { station, month: issued, crop }),
+    [station, province, issued, crop],
   );
   const crops = agri.provinces[station] ?? [];
 
```

Thêm vào cuối `website_ui/src/styles.css` (nhãn "Phát hành … · model-v1" ở header):

```css
.version { font-size: 12px; color: #475569; white-space: nowrap; }
.version.warn { color: #b45309; }   /* /health báo degraded: mô hình không khớp FROZEN hoặc chưa có dự báo */
```

**Kiểm tra:**

```bash
cd website_ui && VITE_API_URL=/api npm run build
grep -rl "Trả lời mẫu" dist/ || echo "không còn mock trong bản build"
```

3 luồng chạy không lỗi: (1) bản đồ → chọn tỉnh → biểu đồ + SHAP; (2) khuyến nghị (cả đơn vị gộp) + trích dẫn; (3) trang Mô hình hiện CI, baseline, E1a–E1g. Tải lại trang con không 404; inset Hoàng Sa, Trường Sa vẫn hiện.

> **Về tiêu chí FLOW 8.4 "`grep -r mock website_ui/src` chỉ còn trong test":** `index.js` vẫn nhắc tới `./mock.js` cho chế độ dev. Nếu muốn đạt đúng nguyên văn: chuyển `src/api/mock.js` + `src/data/history.json` sang `website_ui/dev/` và đổi đường dẫn import; kiểm trên `dist/` như trên là kiểm điều thực chất (người dùng không bao giờ thấy số giả).

**Trang Mô hình:** `/metrics` đã trả `ci95` và `criteria`; thêm vào `ModelPage.jsx` một bảng nhỏ:

```jsx
{m.criteria?.length > 0 && (
  <table className="tbl">
    <thead><tr><th>Tiêu chí</th><th>Nội dung</th><th>Kết quả</th></tr></thead>
    <tbody>
      {m.criteria.map((c) => (
        <tr key={c.id}><td>{c.id}</td><td>{c.text}</td><td>{c.passed ? "✓ đạt" : "✗ chưa đạt"}</td></tr>
      ))}
    </tbody>
  </table>
)}
```

và trong bảng recall, cột BA hiện `fmtNum(h.balanced_accuracy)` kèm `[{fmtNum(h.ci95.balanced_accuracy[0])}; {fmtNum(h.ci95.balanced_accuracy[1])}]`.

## 3.2. PostgreSQL + pgvector (Thứ Tư 18/11, buổi sáng)

**Thiết kế:** CSV vẫn là **nguồn sự thật**; DB là bản sao để truy vấn, dựng lại được bất cứ lúc nào bằng `--load`. Mỗi bảng được ghi đè trong **một giao dịch** (TRUNCATE + INSERT), nên job tháng lỗi giữa chừng không để DB nửa cũ nửa mới. Chỉ mục `hnsw` trên `chunks.embedding` cho truy vấn vector khi kho lớn; với vài nghìn đoạn, `Retriever` vẫn đọc file `embeddings.npy` (nhanh hơn, không phụ thuộc DB).

**File mới `src/mekong/storage/db.py`:**

```python
"""PostgreSQL 16 + pgvector (FLOW 8.1): nạp kết quả đã tính vào DB và đọc lại cho API.

Chạy:  python -m mekong.storage.db --init        tạo bảng (idempotent)
       python -m mekong.storage.db --load        nạp/ghi đè từ CSV + chỉ mục RAG (gọi trong job tháng)
Biến môi trường: DATABASE_URL=postgresql://mekong:<mật khẩu>@db:5432/mekong
Cài thêm: pip install "psycopg[binary]>=3.2" "pgvector>=0.3" sqlalchemy
CSV vẫn là nguồn sự thật: DB chỉ là bản sao để truy vấn; mất DB thì --load lại từ CSV.
"""
import argparse
import glob
import json
import os

import numpy as np
import pandas as pd

from mekong.config import get_path, load_config

SCHEMA = """
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE IF NOT EXISTS monthly_features (
  station text NOT NULL, month text NOT NULL, spei1 real, spei3 real, spei6 real, spei12 real,
  precip_sum real, et0_sum real, "D" real, tmax_mean real, sm_0_7 real, easterly_wind real,
  q_tc_anom real, q_kr_anom real, oni real, dmi real, tide_amp_max real,
  PRIMARY KEY (station, month));
CREATE TABLE IF NOT EXISTS forecasts (
  run_month text NOT NULL, station text NOT NULL, horizon int NOT NULL, target_month text NOT NULL,
  spei_pred real, q10 real, q90 real, p_drought real, p_normal real, p_wet real, cls int,
  model_version text NOT NULL, data_note text, PRIMARY KEY (run_month, station, horizon, model_version));
CREATE TABLE IF NOT EXISTS salinity_risk (
  run_month text NOT NULL, station text NOT NULL, horizon int NOT NULL, target_month text NOT NULL,
  sri real, flow real, drought real, wind real, tide real, factor real, dry boolean, level text,
  PRIMARY KEY (run_month, station, horizon));
CREATE TABLE IF NOT EXISTS chunks (
  id text PRIMARY KEY, doc_id text, title text, heading text, text text, page int,
  provinces text[], status text, effective_date text, embedding vector(1024));
CREATE INDEX IF NOT EXISTS chunks_embedding_hnsw ON chunks USING hnsw (embedding vector_cosine_ops);
"""
HISTORY_COLS = ["spei1", "spei3", "spei6", "spei12", "precip_sum", "et0_sum", "D", "tmax_mean", "sm_0_7",
                "easterly_wind", "q_TC_anom", "q_KR_anom", "oni", "dmi", "tide_amp_max"]


def engine():
    from sqlalchemy import create_engine
    url = os.environ["DATABASE_URL"].replace("postgresql://", "postgresql+psycopg://", 1)
    return create_engine(url, pool_pre_ping=True)


def init(eng):
    with eng.begin() as con:
        for stmt in filter(str.strip, SCHEMA.split(";")):
            con.exec_driver_sql(stmt)


def replace(eng, table, df):
    """Ghi đè cả bảng trong MỘT giao dịch: job lỗi giữa chừng không để DB nửa cũ nửa mới."""
    with eng.begin() as con:
        con.exec_driver_sql(f'TRUNCATE "{table}"')
        df.to_sql(table, con, if_exists="append", index=False, method="multi", chunksize=1000)


def load_all(cfg, eng):
    proc, kidx = get_path(cfg, "processed"), get_path(cfg, "knowledge") / "index"
    full = pd.read_csv(proc / "dataset_monthly_full.csv")
    hist = full[["station", "date", *HISTORY_COLS]].assign(month=full["date"].str[:7]).drop(columns="date")
    replace(eng, "monthly_features", hist.rename(columns={"q_TC_anom": "q_tc_anom", "q_KR_anom": "q_kr_anom"}))
    files = sorted(glob.glob(str(proc / "forecast_*.csv")))
    if files:
        replace(eng, "forecasts", pd.concat([pd.read_csv(f) for f in files], ignore_index=True))
    if (proc / "salinity_risk.csv").exists():
        replace(eng, "salinity_risk", pd.read_csv(proc / "salinity_risk.csv"))
    if (kidx / "chunks.jsonl").exists():
        from pgvector.psycopg import register_vector  # noqa: F401  (kiểu vector cho psycopg)
        chunks = [json.loads(ln) for ln in open(kidx / "chunks.jsonl", encoding="utf-8")]
        emb = np.load(kidx / "embeddings.npy")
        rows = pd.DataFrame([{k: c.get(k) for k in ("id", "doc_id", "title", "heading", "text", "page",
                                                       "provinces", "status", "effective_date")} for c in chunks])
        rows["embedding"] = [str(list(map(float, v))) for v in emb]
        replace(eng, "chunks", rows)


def read(eng, table):
    """API dùng khi DATA_BACKEND=db."""
    return pd.read_sql_table(table, eng)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--init", action="store_true")
    ap.add_argument("--load", action="store_true")
    args = ap.parse_args(argv)
    eng = engine()
    if args.init:
        init(eng)
    if args.load:
        load_all(load_config(args.config), eng)
    print("xong")


if __name__ == "__main__":
    main()
```

`api/main.py` (Sprint 3) đã có nhánh `DATA_BACKEND=db` trong `Store.reload` đọc 3 bảng `forecasts`, `salinity_risk`, `monthly_features` với cùng hình dạng như CSV.

**Lệnh:**

```bash
docker compose up -d db
DATABASE_URL=postgresql://mekong:$POSTGRES_PASSWORD@localhost:5432/mekong \
  PYTHONPATH=src .venv/bin/python -m mekong.storage.db --init --load
```

(Muốn gọi từ máy host, thêm `ports: ["127.0.0.1:5432:5432"]` cho dịch vụ db khi phát triển; **không** mở cổng này trên VPS.)

## 3.3. Docker local (Thứ Tư 18/11)

**Kiến trúc:**

```
 internet ─► caddy :80/:443 (HTTPS) ─► web: nginx (dist/ + /api/ → api:8000) ─► api: FastAPI ─► db: PostgreSQL 16 + pgvector
                                                                                 │ mount: data/processed, data/knowledge,
                                                                                 │        models (ro), logs, hf_cache
```

**File mới `docker/api.Dockerfile`:**

```dockerfile
# API + RAG (không có thư viện huấn luyện nặng). Build từ gốc repo: docker build -f docker/api.Dockerfile .
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app/src HF_HOME=/cache/hf
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
# torch bản CPU TRƯỚC, để sentence-transformers không kéo bản CUDA (vài GB)
RUN pip install --no-cache-dir torch==2.5.1 --index-url https://download.pytorch.org/whl/cpu
COPY requirements-api.txt .
RUN pip install --no-cache-dir -r requirements-api.txt
COPY src/ src/
COPY config.yaml .
COPY data/external/ data/external/
# data/processed, data/knowledge/index, models, logs được MOUNT (job tháng cập nhật mà không build lại image)
RUN useradd -m app && mkdir -p /cache/hf logs && chown -R app /app /cache
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s CMD curl -fsS localhost:8000/health || exit 1
CMD ["uvicorn", "mekong.api.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
```

**File mới `docker/web.Dockerfile`:**

```dockerfile
# Giai đoạn 1: build tĩnh bằng npm ci (một lockfile: package-lock.json)
FROM node:20-alpine AS build
WORKDIR /web
COPY website_ui/package.json website_ui/package-lock.json ./
RUN npm ci
COPY website_ui/ ./
ENV VITE_API_URL=/api
RUN npm run build
# Giai đoạn 2: nginx phục vụ dist/ và chuyển /api tới dịch vụ api
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist /usr/share/nginx/html
```

**File mới `docker/nginx.conf`:**

```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  # tải lại trang con không 404 (R8)
  location / { try_files $uri /index.html; }
  location /api/ {
    proxy_pass http://api:8000/;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header Host $host;
    proxy_read_timeout 120s;
  }
  # không bao giờ phục vụ file ẩn (.env, .git)
  location ~ /\. { deny all; return 404; }
}
```

**File mới `docker/Caddyfile`:**

```
# HTTPS tự động (Let's Encrypt). Thay bằng tên miền thật, bản ghi A trỏ về IP VPS, mở cổng 80 + 443.
{$DOMAIN} {
  encode gzip
  reverse_proxy web:80
}
```

**Thay file rỗng `docker-compose.yml`:**

```yaml
# FLOW 8.1: db + api + web (+ caddy cho HTTPS). Chạy: docker compose up -d --build
services:
  db:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_DB: mekong
      POSTGRES_USER: mekong
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?đặt trong .env}
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U mekong -d mekong"]
      interval: 10s
      retries: 5
    restart: unless-stopped

  api:
    build: {context: ., dockerfile: docker/api.Dockerfile}
    env_file: .env
    environment:
      DATABASE_URL: postgresql://mekong:${POSTGRES_PASSWORD}@db:5432/mekong
      DATA_BACKEND: ${DATA_BACKEND:-db}          # csv = phương án lùi nếu DB chưa ổn định (FLOW 8.3 bước 2)
    volumes:
      - ./data/processed:/app/data/processed:ro
      - ./data/knowledge:/app/data/knowledge:ro
      - ./models:/app/models:ro
      - ./reports:/app/reports:ro
      - ./logs:/app/logs
      - hf_cache:/cache/hf                        # bge-m3 chỉ tải MỘT lần
    depends_on:
      db: {condition: service_healthy}
    restart: unless-stopped

  web:
    build: {context: ., dockerfile: docker/web.Dockerfile}
    depends_on: [api]
    restart: unless-stopped

  caddy:
    image: caddy:2.8-alpine
    environment: {DOMAIN: "${DOMAIN:-localhost}"}
    ports: ["80:80", "443:443"]
    volumes:
      - ./docker/Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
    depends_on: [web]
    restart: unless-stopped

volumes:
  pgdata:
  hf_cache:
  caddy_data:
```

**File mới `requirements-api.txt`:**

```text
# Phụ thuộc của container api (torch CPU cài riêng trong Dockerfile)
numpy>=1.26
pandas>=2.2
scipy>=1.11
scikit-learn>=1.4
joblib>=1.3
pyyaml>=6.0
python-dotenv>=1.0
fastapi>=0.115
uvicorn[standard]>=0.30
pydantic>=2.7
shap>=0.46
anthropic>=2.3
sentence-transformers>=3.0
rank-bm25>=0.2.2
underthesea>=6.8
pypdf>=4.0
psycopg[binary]>=3.2
pgvector>=0.3
sqlalchemy>=2.0
```

**Sửa `.env.example`:**

```
# Sao thành .env trên máy chủ, chmod 600 .env. KHÔNG commit .env.
ANTHROPIC_API_KEY=
POSTGRES_PASSWORD=
DOMAIN=mekodrought.example.vn
ALLOWED_ORIGINS=https://mekodrought.example.vn
ADMIN_TOKEN=            # chuỗi ngẫu nhiên: openssl rand -hex 24
DATA_BACKEND=db         # csv nếu chưa dùng PostgreSQL
```

**Lệnh:**

```bash
make monthly MONTH=2026-10 || true   # hoặc chạy tay predict/sri/pregenerate để có dữ liệu tính sẵn
cp .env.example .env && chmod 600 .env   # điền giá trị
docker compose up -d --build
docker compose exec api python -m mekong.storage.db --init --load
curl -s localhost/api/health      # (Caddy với DOMAIN=localhost phục vụ cả http)
```

**Kiểm tra:** `/api/health` trả `ok`, `frozen_ok: true`; mở `http://localhost` thấy bản đồ; tải lại trang con không 404; `docker stats`: RAM `api` < 3 GB sau khi nạp mô hình; `DATA_BACKEND=csv docker compose up -d api` vẫn chạy (phương án lùi).

## 3.4. Deploy VPS với HTTPS (Thứ Năm 19/11 – mốc không được trượt)

**Cấu hình:** Linux, ≥ 4 GB RAM (khuyến nghị 8 GB vì bge-m3 + reranker), 2 vCPU, 30 GB. 4 GB thì thêm swap 4 GB hoặc `rag.rerank: false`. Một tên miền có bản ghi A trỏ về IP VPS.

```bash
# 1) máy chủ
sudo apt update && sudo apt install -y docker.io docker-compose-plugin ufw
sudo adduser --disabled-password deploy && sudo usermod -aG docker deploy
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
# 2) mã + mô hình đóng băng + dữ liệu tính sẵn
sudo -iu deploy && git clone <repo> /srv/mekodrought && cd /srv/mekodrought
#    tải models/*.joblib từ GitHub Release, rsync data/processed, data/knowledge từ máy dev
PYTHONPATH=src python3 -m mekong.forecasting.frozen --check     # FROZEN OK
# 3) bí mật
cp .env.example .env && chmod 600 .env && nano .env
# 4) chạy
docker compose up -d --build && docker compose exec api python -m mekong.storage.db --init --load
docker compose logs -f caddy      # chờ "certificate obtained successfully"
```

**Kiểm tra từ bên ngoài** (điện thoại 4G, không dùng mạng nhà):

| # | Mục | Đạt khi |
|---|-----|---------|
| W4 | URL công khai | HTTPS, chứng chỉ hợp lệ |
| W5 | Khởi động lại | `docker compose restart` xong, trang vẫn chạy; `sudo reboot` xong vẫn tự lên (`restart: unless-stopped`) |
| W6 | Hạn mức | `/chat` lần thứ 21 trong giờ trả 429; Origin lạ không có header CORS |

**Trễ đến chiều 19/11:** `DOMAIN=:80` (HTTP) để có URL ngay, bật HTTPS 20/11. Máy yếu: `rag.rerank: false`, rồi embedding nhỏ hơn, cuối cùng tắt `/chat` (UI vẫn có 2/3 luồng nhờ giải thích sinh trước).

## 3.5. Kiểm tra bảo mật nhanh (Thứ Sáu 20/11, ~2 giờ)

```bash
D=https://<tên miền>
curl -sI $D/api/health | head -1
for i in $(seq 1 21); do curl -s -o /dev/null -w "%{http_code} " -X POST $D/api/chat \
  -H 'Content-Type: application/json' -d '{"message":"hạn mặn","station":"BT"}'; done; echo   # cuối: 429
curl -sI -H "Origin: https://evil.example" $D/api/health | grep -i access-control || echo "không cấp CORS"
curl -s -o /dev/null -w "%{http_code}\n" $D/.env                                           # 404
curl -s -o /dev/null -w "%{http_code}\n" -X POST $D/api/admin/reload                        # 403
docker compose logs api | grep -ci "sk-ant" || echo "không lộ khóa"
```

Đặt thêm **giới hạn chi tiêu** trong bảng điều khiển Anthropic (lớp bảo vệ ngoài mã). Cổng 5432 của db không mở ra ngoài (compose không khai báo `ports` cho db).

## 3.6. CI bằng GitHub Actions (Thứ Sáu 20/11)

**Thiết kế:** CI không có dữ liệu thật (đã gitignore): test cần dataset tự `skip` (đã viết sẵn bằng `skipif`); test luật, RAG (encoder giả), API (dữ liệu tổng hợp), evaluate chạy đầy đủ. Không cài torch.

**File mới `requirements-ci.txt`:**

```text
# CI nhẹ: không torch, không sentence-transformers (test RAG dùng encoder giả)
numpy>=1.26
pandas>=2.2
scipy>=1.11
scikit-learn>=1.4
joblib>=1.3
pyyaml>=6.0
python-dotenv>=1.0
requests>=2.31
pytest>=8.0
fastapi>=0.115
httpx>=0.27
pydantic>=2.7
rank-bm25>=0.2.2
anthropic>=2.3
ruff>=0.6
```

**File mới `.github/workflows/ci.yml`:**

```yaml
name: ci
on: [push, pull_request]
jobs:
  python:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: {python-version: "3.12", cache: pip, cache-dependency-path: requirements-ci.txt}
      - run: pip install -r requirements-ci.txt
      # dữ liệu thật đã gitignore -> các test cần dataset tự skip; còn lại chạy trên dữ liệu tổng hợp
      - run: python -m pytest -q
      - run: ruff check src tests --select E9,F63,F7,F82   # chỉ chặn lỗi cú pháp / tên chưa định nghĩa
  web:
    runs-on: ubuntu-latest
    defaults: {run: {working-directory: website_ui}}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: {node-version: 20, cache: npm, cache-dependency-path: website_ui/package-lock.json}
      - run: npm ci
      - run: VITE_API_URL=/api npm run build
      - run: "! grep -rl 'Trả lời mẫu' dist/"     # FLOW 8.4: bản build không còn mock
```

**Kiểm tra:** push một thay đổi nhỏ → xanh; cố ý làm hỏng một test → đỏ; sửa lại.

## 3.7. Job cập nhật hàng tháng (Thứ Sáu 20/11)

**Thuật toán (`scripts/monthly.sh`, target `make monthly`):**

1. Lưu bản dữ liệu ngoài theo ngày vào `data/external/history/` (truy vết hiệu chỉnh hồi tố, G3).
2. `fetch → external → validate → build`, rồi K3–K12 (`--record`) và **G2** (dữ liệu ≤ 2025-09 không đổi).
3. Tháng phát hành = tháng gần nhất có `spei3` đủ 13 trạm.
4. `frozen --check` → `predict --allow-lag-fallback` → `sri` → `pregenerate`.
5. `DATA_BACKEND=db` thì `storage.db --load`; cuối cùng `POST /admin/reload`.
6. `set -euo pipefail`: bước nào lỗi thì dừng, API không được nạp lại → web vẫn phục vụ tháng cũ.

**File mới `scripts/monthly.sh`:**

```bash
#!/usr/bin/env bash
# Job hàng tháng (FLOW khối 14): crawl -> build -> kiểm -> dự báo bằng mô hình ĐÓNG BĂNG -> SRI -> khuyến nghị -> DB/API.
# Cron trên VPS:  0 3 10 * *  cd /srv/mekodrought && make monthly >> logs/monthly.log 2>&1
# Bước nào lỗi thì dừng ngay (set -e): forecast_<tháng>.csv, SRI và advice chỉ được ghi khi các bước trước đều qua,
# API chỉ nạp lại ở bước cuối, nên web vẫn phục vụ tháng cũ nếu job tháng này hỏng.
set -euo pipefail
PY=${PY:-.venv/bin/python}
RUN="env PYTHONPATH=src $PY -m"
TODAY=$(date +%F)
echo "=== monthly $TODAY ==="

# 1) lưu bản dữ liệu ngoài theo ngày + ghi độ lệch so với lần trước (G3)
mkdir -p data/external/history logs
for f in oni.ascii.txt dmi.had.long.data discharge_daily.csv; do
  cp "data/external/$f" "data/external/history/${f%.*}_$TODAY.${f##*.}"
done

# 2) dữ liệu mới (period.end: auto) + kiểm
$RUN mekong.ingestion.open_meteo
$RUN mekong.ingestion.external
$RUN mekong.quality.validate
$RUN mekong.features.build
$RUN mekong.quality.dataset_checks --record        # K3–K10, K12; mốc SHA mới vì dữ liệu dài thêm
$RUN mekong.quality.snapshot --compare --tag 2025   # G2: dữ liệu ≤ 2025-09 phải không đổi

# 3) tháng phát hành = tháng gần nhất đủ dữ liệu ở 13 trạm
MONTH=$($PY - <<'EOF'
import pandas as pd
d = pd.read_csv("data/processed/dataset_monthly_full.csv", parse_dates=["date"])
ok = d.dropna(subset=["spei3", "spei3_lag1"]).groupby("date")["station"].nunique()
print(ok[ok == 13].index.max().strftime("%Y-%m"))
EOF
)
echo "tháng phát hành: $MONTH"

# 4) mô hình đóng băng
$RUN mekong.forecasting.frozen --check
$RUN mekong.forecasting.predict --month "$MONTH" --allow-lag-fallback
$RUN mekong.salinity.sri
$RUN mekong.rag.pregenerate --month "$MONTH"

# 5) đưa lên DB (nếu dùng) và báo API nạp lại
if [ "${DATA_BACKEND:-csv}" = "db" ]; then $RUN mekong.storage.db --load; fi
curl -fsS -X POST -H "x-admin-token: ${ADMIN_TOKEN:?}" http://localhost/api/admin/reload > /dev/null
echo "=== xong $MONTH ==="
```

**Cron trên VPS** (job chạy trên host, dùng `.venv` của host; API trong container đọc thư mục mount):

```bash
crontab -e
0 3 10 * *  cd /srv/mekodrought && set -a && . ./.env && set +a && make monthly >> logs/monthly.log 2>&1
```

**Kiểm tra:** chạy tay `make monthly` một lần trên VPS; header web đổi "Phát hành …"; `logs/monthly.log` có dòng `=== xong`. Dự báo 2026-11 do cron chạy ngày **10/12/2026** (bằng chứng tầng 5 thứ hai).

## 3.8. Nghiệm thu bằng dữ liệu mới (Thứ Bảy 21/11)

**Năm tầng (FLOW 5.1):**

| Tầng | Dữ liệu | Code | Dùng để |
|---|---|---|---|
| 1 CV 10 fold | 2010–2021 | Sprint 2 `train.py` | chọn cấu hình |
| 2 Val | 2019-01 → 2021-09 | fold 10 | phát hiện overfit theo giai đoạn |
| 3 Test | 2022-01 → 2025-09 | Sprint 2 `select.py` | **E1 chính thức** |
| 4 **Holdout tiến** | phát hành 2025-10 → tháng có đáp án (dữ liệu crawl **sau** khi đóng băng) | `verify_forward.py` | xác nhận không suy giảm: BA nằm trong (hoặc trên) CI của tầng 3 |
| 5 Live | 2026-10, 2026-11 | `live-2026-*` tags | minh chứng hệ thống chạy thật, không kết luận thống kê |

**Thuật toán (`forecasting/verify_forward.py`):**

1. `frozen --check` (bên trong `forecast_month`).
2. Với mỗi tháng phát hành m từ 2025-10 đến tháng cuối có SPEI-3 − 1: dự báo h1–h3 bằng mô hình đóng băng (cùng đường code với vận hành).
3. Ghép đáp án SPEI-3 tháng m + h từ ERA5 đã crawl (cùng pipeline, chuẩn 1991–2020); bỏ cặp chưa có đáp án.
4. Đánh dấu `preliminary_era5t` cho 3 tháng đáp án cuối (ERA5T); **chấm lại tháng 2/2027**.
5. Mỗi h: accuracy, BA + CI bootstrap theo tháng, recall Hạn, ma trận nhầm lẫn, RMSE, độ phủ q10–q90; so với BA test và CI test: `within_test_ci`, `degraded` (giảm > 0,10).
6. Ghi `forward_pred.csv`, `forward_verification.json`.

Với dữ liệu đến 2026-09 (FLOW 5.1: 11–13 tháng, khoảng 143–169 dòng mỗi horizon), CI tầng 4 sẽ **rộng**; kết luận đúng là "không có bằng chứng suy giảm" chứ không phải "đã kiểm định lại".

**File mới `src/mekong/forecasting/verify_forward.py`:**

```python
"""Nghiệm thu tầng 4 (holdout tiến 2025-10 → nay) bằng mô hình ĐÃ ĐÓNG BĂNG (FLOW 5.1, 5.3).

Chạy:  python -m mekong.forecasting.verify_forward [--start 2025-10]
"So với thực tế" = SPEI-3 tính lại từ ERA5 crawl về sau, cùng pipeline build, giai đoạn chuẩn 1991–2020.
Chỉ giữ cặp (tháng phát hành, h) đã có đáp án. 3 tháng đáp án cuối là ERA5T sơ bộ -> đánh dấu, chấm lại 02/2027.
Đầu ra: data/processed/forward_pred.csv, reports/forward_verification.json
"""
import argparse
import json

import numpy as np
import pandas as pd
from sklearn.metrics import balanced_accuracy_score

from mekong.config import get_path, load_config, setup_logging
from mekong.forecasting.evaluate import bootstrap_ci, classification_metrics, interval_coverage, regression_metrics
from mekong.forecasting.predict import forecast_month
from mekong.forecasting.preprocess import to_class


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--config", default=None)
    ap.add_argument("--start", default="2025-10")
    args = ap.parse_args(argv)
    cfg = load_config(args.config)
    log = setup_logging("verify_forward", cfg)
    fc, proc, rep = cfg["forecasting"], get_path(cfg, "processed"), get_path(cfg, "reports")
    full = pd.read_csv(proc / "dataset_monthly_full.csv", parse_dates=["date"])
    truth = full.dropna(subset=["spei3"]).set_index(["date", "station"])["spei3"]
    last_obs = truth.index.get_level_values(0).max()
    preds = []
    for m in pd.date_range(args.start, last_obs - pd.DateOffset(months=1), freq="MS"):
        try:
            preds.append(forecast_month(cfg, m.strftime("%Y-%m"), allow_fallback=True))
        except ValueError as e:
            log.warning("bỏ %s: %s", m.date(), e)
    if not preds:
        raise SystemExit("chưa có tháng phát hành nào có đáp án")
    p = pd.concat(preds, ignore_index=True)
    p["target"] = pd.to_datetime(p["target_month"])
    p["y_reg"] = [truth.get((t, s), np.nan) for t, s in zip(p["target"], p["station"])]
    p = p.dropna(subset=["y_reg"])
    p["y_cls"] = to_class(p["y_reg"], fc["class_thresholds"])
    p["preliminary_era5t"] = p["target"] > last_obs - pd.DateOffset(months=3)
    p.to_csv(proc / "forward_pred.csv", index=False)

    test = json.loads((rep / "week4_test_results.json").read_text(encoding="utf-8"))
    out = {"n_pairs": int(len(p)), "issue_months": sorted(p["run_month"].unique().tolist()),
           "last_observed": f"{last_obs:%Y-%m}", "rescore_after": "2027-02 (ERA5T -> ERA5)"}
    for h, g in p.groupby("horizon"):
        m = classification_metrics(g["y_cls"], g["cls"])
        ba, lo, hi = bootstrap_ci(g["y_cls"].to_numpy(), g["cls"].to_numpy(), g["run_month"], balanced_accuracy_score)
        t = test[f"h{h}"]
        t_lo, t_hi = t["ci95"]["balanced_accuracy"]
        out[f"h{h}"] = {"n": int(len(g)), "n_months": int(g["run_month"].nunique()),
                        "accuracy": m["accuracy"], "balanced_accuracy": ba, "ci95": [lo, hi],
                        "drought_recall": m["drought_recall"], "confusion": m["confusion"],
                        "rmse": regression_metrics(g["y_reg"], g["spei_pred"])["rmse"],
                        "coverage_q10_q90": interval_coverage(g["y_reg"], g["q10"], g["q90"]),
                        "test_ba": t["model"]["balanced_accuracy"], "test_ci95": [t_lo, t_hi],
                        "within_test_ci": bool(t_lo <= ba <= t_hi) or ba > t_hi,
                        "degraded": bool(t["model"]["balanced_accuracy"] - ba > 0.10)}
        log.info("h%d: %d cặp, BA %.3f [%.3f; %.3f] (test %.3f [%.3f; %.3f])",
                 h, len(g), ba, lo, hi, t["model"]["balanced_accuracy"], t_lo, t_hi)
    (rep / "forward_verification.json").write_text(json.dumps(out, ensure_ascii=False, indent=2, default=float))


if __name__ == "__main__":
    main()
```

**Mặn trên 2025–2026:** nếu có nhãn, `python -m mekong.salinity.labels` cho bảng chéo + kappa trên mùa khô 2025, 2026 (độc lập, FLOW 6). Không có nhãn thì ghi rõ.

## 3.9. Scorecard và báo cáo cuối (21–22/11)

**Cách chấm** (trọng số ROADMAP_TONGTHE 10.6, ngưỡng FLOW): E1 30% = 0,35·[E1a] + 0,25·[E1b] + 0,25·[E1c] (½ nếu BA h2 ≥ 0,55) + 0,15·[E1d]; C 15% = 0,3·[đủ phạm vi] + 0,2·[SRI = 0 mùa mưa] + 0,5·min(1, tỉ lệ Cao C4 / 0,8); E4 25% = 0,3·min(1, Hit@5/0,8) + 0,3·min(1, trích dẫn đúng/0,9) + 0,2·min(1, từ chối đúng/0,8) + 0,2·[luật pass]; E2, E3 15% mỗi mục = tỉ lệ W1–W3, W4–W6. Lần chạy đầu tạo mẫu `reports/final_checklist.json` để điền tay.

**File mới `src/mekong/quality/scorecard.py`:**

```python
"""Điểm mức độ thành công của đồ án từ file kết quả thật (ROADMAP_TONGTHE 10.6, ngưỡng theo FLOW 4.2, 6, 7.3).

Chạy:  python -m mekong.quality.scorecard
Đầu vào: reports/week4_test_results.json, data/processed/salinity_risk*.csv, reports/week6_rag_eval.csv,
         reports/final_checklist.json (điền tay sau khi kiểm tra web/deploy và chấm trích dẫn)
Đầu ra: reports/scorecard.json. Thiếu file -> tiêu chí đó 0 điểm, in rõ lý do.
"""
import json

import pandas as pd

from mekong.config import get_path, load_config
from mekong.salinity.sri import check_c4

WEIGHTS = {"E1": 0.30, "C": 0.15, "E4": 0.25, "E2": 0.15, "E3": 0.15}
CHECKLIST_KEYS = ["rag_correct_citation_rate", "rules_tests_pass", "W1_no_mock", "W2_three_flows", "W3_map",
                  "W4_docker", "W5_https_ci", "W6_monthly_job"]


def score_e1(r):
    c = {x["id"]: x["passed"] for x in r["criteria"]}
    ba2 = r["h2"]["model"]["balanced_accuracy"]
    e1c = 1.0 if c["E1c"] else 0.5 if ba2 >= 0.55 else 0.0
    return 0.35 * c["E1a"] + 0.25 * c["E1b"] + 0.25 * e1c + 0.15 * c["E1d"]


def score_c(proc, n_stations):
    risk = pd.read_csv(proc / "salinity_risk.csv")
    obs = pd.read_csv(proc / "salinity_risk_observed.csv")
    recent = risk[risk["run_month"] >= "2019-01"]
    s1 = len(recent) == n_stations * recent["run_month"].nunique() * 3 and recent["sri"].notna().all()
    s2 = (risk.loc[~risk["dry"], "sri"].abs() < 1e-9).all()
    c4 = check_c4(obs)
    return 0.3 * s1 + 0.2 * s2 + 0.5 * min(1, c4["n_high"] / max(c4["n_cells"], 1) / 0.8)


def score_e4(rep, chk):
    df = pd.read_csv(rep / "week6_rag_eval.csv")
    inc, out = df[df["in_corpus"] == 1], df[df["in_corpus"] == 0]
    refusal = (out["status"] == "no_document").mean() if len(out) else 0
    return (0.3 * min(1, inc["hit5"].mean() / 0.8) + 0.3 * min(1, chk["rag_correct_citation_rate"] / 0.9)
            + 0.2 * min(1, refusal / 0.8) + 0.2 * chk["rules_tests_pass"])


def main():
    cfg = load_config()
    rep, proc = get_path(cfg, "reports"), get_path(cfg, "processed")
    chk_path = rep / "final_checklist.json"
    if not chk_path.exists():
        chk_path.write_text(json.dumps({k: (0.0 if "rate" in k else False) for k in CHECKLIST_KEYS}, indent=2))
        print(f"đã tạo mẫu {chk_path}: điền số thật rồi chạy lại")
    chk = json.loads(chk_path.read_text())
    parts = {}
    for key, fn in (("E1", lambda: score_e1(json.loads((rep / "week4_test_results.json").read_text()))),
                    ("C", lambda: score_c(proc, len(cfg["stations"]))),
                    ("E4", lambda: score_e4(rep, chk)),
                    ("E2", lambda: sum(chk[k] for k in ("W1_no_mock", "W2_three_flows", "W3_map")) / 3),
                    ("E3", lambda: sum(chk[k] for k in ("W4_docker", "W5_https_ci", "W6_monthly_job")) / 3)):
        try:
            parts[key] = float(fn())
        except FileNotFoundError as e:
            parts[key] = 0.0
            print(f"{key}: chưa có {e.filename}")
    total = 100 * sum(WEIGHTS[k] * v for k, v in parts.items())
    for k, v in parts.items():
        print(f"{k:3s} trọng số {WEIGHTS[k]:.0%}  điểm {v:.2f}  đóng góp {100 * WEIGHTS[k] * v:5.1f}")
    print(f"TỔNG: {total:.1f} / 100")
    (rep / "scorecard.json").write_text(json.dumps({"parts": parts, "weights": WEIGHTS, "total": total}, indent=2))


if __name__ == "__main__":
    main()
```

**Quy tắc kết luận:** ≥ 80 và tầng 4 không `degraded` → "Thành công"; 70–79 "Đạt phần lớn"; 60–69 "Đạt cốt lõi"; < 60 "Chưa đạt". Không nâng điểm bằng cách sửa tiêu chí.

**Báo cáo cuối `docs/sprint4_report.md`:** (1) mục tiêu, phạm vi, phần đã cắt; (2) dữ liệu và K1–K13, G1–G3, test khóa; (3) mô hình: ứng viên, baseline, E1a–E1g kèm CI, đăng ký trước; (4) mặn: công thức, C4, giới hạn; (5) RAG + luật: Hit@5, trích dẫn, từ chối; (6) hệ thống: kiến trúc, DB, deploy, bảo mật, job tháng; (7) tầng 1–5 và scorecard; (8) hạn chế và hướng mở rộng (mục 5.2). Kèm ảnh 5 trang chính và video 2–3 phút.

## 3.10. Ngày đệm và phát hành (Thứ Hai 23/11)

1. Xử lý việc tồn. 2. `make test` + CI xanh; `git tag -a v1.0 -m "Bản nộp đồ án"`. 3. Kiểm URL từ 2 thiết bị. 4. Sao lưu: repo, `models/` đóng băng, `data/processed`, báo cáo PDF, `pg_dump`.

# 4. Nghiệm thu Sprint 4 (cổng cuối)

| # | Hạng mục | Cách kiểm | Đạt khi |
|---|----------|-----------|---------|
| N1 (W1) | Không còn mock | `grep` trên `dist/`; tab Network | không request/số liệu mẫu |
| N2 (W2) | 3 luồng | thao tác tay | không lỗi |
| N3 (W3) | Bản đồ | xem | 13/6 tỉnh tô theo lớp hạn và mức mặn; Hoàng Sa, Trường Sa; tháng phát hành |
| N4 (W4) | **URL HTTPS** | điện thoại 4G | có |
| N5 | Docker 3 dịch vụ | `docker compose ps` trên máy sạch | db, api, web (+ caddy) healthy |
| N6 (W5) | Khởi động lại + CI | `restart`, `reboot`; GitHub Actions | vẫn chạy; CI xanh |
| N7 | Bảo vệ | mục 3.5 | 429, không CORS lạ, `.env` 404, reload 403 |
| N8 (W6) | Job tháng | `make monthly` + cron, `logs/monthly.log` | chạy thành công ≥ 1 lần |
| N9 | Tầng 4 | `forward_verification.json` | có số liệu + CI; kết luận đúng quy tắc |
| N10 | Scorecard | `scorecard.json` | mục tiêu ≥ 80, tối thiểu 70 |
| N11 | Báo cáo | `docs/sprint4_report.md` | đủ 8 mục |
| N12 | Phát hành | tag `v1.0` | có |

**"Xong 4 tuần"** = N4 + N1 + N5 + N10 + N11.

```text
[ ] make check-model OK     [ ] make test + CI xanh     [ ] URL: ______________________
[ ] Tài liệu RAG: … / 60     [ ] Nhãn mặn: … / 100       [ ] Scorecard: … / 100
[ ] Báo cáo cuối + video     [ ] Tag v1.0 + sao lưu (kể cả pg_dump)
```

# 5. Phần nâng cao và hướng phát triển

## 5.1. Làm nếu còn thời gian

| Nâng cao | Hộp thời gian | Cách làm | Giữ lại khi |
|----------|---------------|----------|-------------|
| Trang "Độ tin cậy" | 3 giờ | reliability (`week4_reliability_h*.csv` qua endpoint mới), bảng baseline | phản biện thấy rõ tính trung thực |
| Biểu ngữ "dữ liệu chưa mới" | 1 giờ | tháng phát hành cũ hơn 40 ngày → banner vàng | có |
| Giám sát | 1 giờ | dịch vụ ping `/api/health` mỗi 5 phút, email khi lỗi | có |
| Sao lưu tự động | 1 giờ | cron tuần: `pg_dump` + `data/processed` + `logs` sang kho ngoài | có |
| Theo dõi trôi dữ liệu (FLOW 9 quy tắc 2) | 2 giờ | job tháng ghi tần suất "Hạn" dự báo so với climatology theo mùa; lệch 3 tháng liền → xem xét v2 | có |

## 5.2. Hướng mở rộng sau đồ án (FLOW 9, theo tác động/công sức)

Mỗi mở rộng là **model-v2**, đóng băng riêng, qua đủ 5 tầng kiểm nghiệm; không ghi đè v1.

1. **M1 SEAS5/C3S** làm đặc trưng (điều kiện: tương quan hindcast với D thật r ≥ 0,6; BA CV h2 tăng ≥ 0,01). Nguồn thông tin mới duy nhất cho h2, h3 (report_29 mục 7.3: h3 ≥ 0,60 cần r ≥ 0,8).
2. **M2** NGBoost / Quantile Regression Forest: lớp, xác suất, q10–q90 từ một phân phối.
3. **M3** hồi quy thứ tự; **M4** boosting ràng buộc đơn điệu; **M5** gộp horizon.
4. **M6** lưới ERA5 0,25° toàn vùng (chỉ sau khi v1 ổn định).
5. **M7** mô hình mặn có học khi ≥ 150 nhãn (ROC-AUC ≥ 0,75, leave-one-season-out).
6. **M8** trạm KTTV mặt đất (chỉ để nghiệm thu); **M9** SPEI-6, SPI (đăng ký trước, báo cáo riêng).
7. **M10 học sâu: không khuyến nghị** với ~258 tháng độc lập.
8. Huấn luyện lại định kỳ mỗi năm sau mùa khô trên toàn bộ dữ liệu, giữ chuẩn SPEI 1991–2020 (FLOW 9 quy tắc 3).

# 6. Rủi ro Sprint 4 và cầu dao

| Rủi ro | Dấu hiệu | Hành động |
|--------|----------|-----------|
| VPS thiếu RAM | `api` bị OOM | swap; `rag.rerank: false`; embedding nhỏ; tắt `/chat` |
| DB lỗi | `api` không lên vì db | `DATA_BACKEND=csv`, gỡ `depends_on` db; deploy bản CSV (FLOW 8.3 bước 2) |
| HTTPS lỗi | Caddy báo ACME | kiểm DNS, cổng 80; tạm `DOMAIN=:80` |
| Docker build chậm | torch kéo CUDA | kiểm dòng `--index-url .../cpu`; build trên VPS |
| Tháng mới thiếu dữ liệu | `predict` báo thiếu | job tự lùi về tháng đủ dữ liệu; UI hiện tháng phát hành |
| Tầng 4 suy giảm | `degraded: true` | không huấn luyện lại; phân tích (ENSO? ERA5T?); v2 là hướng phát triển |
| Scorecard < 80 | sau khi chấm | ghi trung thực |
| Trễ nặng | 19/11 chưa deploy | bản tối thiểu: một container api phục vụ luôn `dist/` qua `StaticFiles`, `DATA_BACKEND=csv`, không `/chat` |

# 7. Sau Sprint 4

- **10/12/2026:** cron phát hành dự báo 2026-11 (tầng 5 thứ hai).
- **Đầu 12/2026:** có đáp án h1 của dự báo live 2026-10 (SPEI-3 tháng 11) → chấm tầng 5.
- **02/2027:** chạy lại `verify_forward.py` khi ERA5T của các tháng cuối đã thành ERA5 (FLOW 5.3 bước 5).
