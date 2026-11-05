// Mock API, cùng chữ ký với các endpoint FastAPI ở roadmap E2.
// Dữ liệu LỊCH SỬ là thật. DỰ BÁO, SHAP, chỉ số mô hình, khuyến nghị, chat là MẪU.
import { addMonths } from "@/lib/domain/calendar";
import { STATION_BY_ID, STATIONS } from "@/lib/domain/stations";
import { SRI_LABELS, sriComponents, sriLevel } from "@/lib/domain/sri";
import type {
  ChatReply, Explanation, Forecast, ForecastHorizon, History, Metrics, Recommendations,
  SalinityHorizon, SalinityRisk, StationId,
} from "../types";
import { agri, calMonth, latestMonth, monthIndex, months, regional, series, type Series, SRI_THRESHOLDS, zOf } from "./dataset";
import { BASE, predictOne } from "./predictor";
import { rules } from "./rules";

const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120));

/** GET /forecast?station=&month= */
export async function getForecast({ station, month = latestMonth }: { station: StationId; month?: string }): Promise<Forecast> {
  const i = monthIndex(month);
  const horizons: ForecastHorizon[] = [1, 2, 3].map((h) => {
    const { mu, sd, probs } = predictOne(station, i, h);
    const target = addMonths(month, h);
    const j = monthIndex(target);
    return {
      h, target, q50: mu, q10: mu - 1.2816 * sd, q90: mu + 1.2816 * sd, probs,
      cls: probs.drought >= Math.max(probs.normal, probs.wet) ? 0 : probs.wet > probs.normal ? 2 : 1,
      observed: j >= 0 ? series[station].spei3[j] : null,
    };
  });
  return delay({ station, issued: month, horizons, mock: true });
}

/** GET /history?station=&from=&to= */
export async function getHistory({ station, from = "1991-01", to = latestMonth }: { station: StationId; from?: string; to?: string }): Promise<History> {
  const a = Math.max(0, monthIndex(from)), b = monthIndex(to);
  const pick = (arr: Series) => arr.slice(a, b + 1);
  const out: Record<string, unknown> = { station, months: months.slice(a, b + 1) };
  for (const [k, v] of Object.entries(series[station])) out[k] = pick(v);
  for (const [k, v] of Object.entries(regional)) out[k] = pick(v);
  return delay(out as unknown as History);
}

/** GET /salinity-risk?month= — SRI của 13 tỉnh cho h1–h3. */
export async function getSalinityRisk({ month = latestMonth }: { month?: string }): Promise<SalinityRisk> {
  const i = monthIndex(month);
  const items = STATIONS.map((s) => ({
    station: s.id,
    horizons: [1, 2, 3].map((h): SalinityHorizon => {
      const target = addMonths(month, h);
      const { mu } = predictOne(s.id, i, h);
      const c = sriComponents({
        qTC: regional.q_TC_anom[i], spei3: mu, windZ: zOf(s.id, "easterly_wind", i),
        tideZ: zOf(s.id, "tide_amp_max", i), coastal: s.coastal, month: calMonth(target),
      });
      return { h, target, sri: c.total, parts: c.parts, factor: c.factor, dry: c.dry,
               level: sriLevel(c.total, c.dry, SRI_THRESHOLDS) };
    }),
  }));
  return delay({ month, thresholds: SRI_THRESHOLDS, labels: SRI_LABELS, items, mock: true });
}

/** GET /explain?station=&h= */
export async function getExplain({ station, h = 1, month = latestMonth }: { station: StationId; h?: number; month?: string }): Promise<Explanation> {
  const { mu, contrib } = predictOne(station, monthIndex(month), h);
  const sorted = [...contrib].sort((a, b) => Math.abs(b.shap) - Math.abs(a.shap));
  return delay({ station, h, month, base: BASE, prediction: mu, values: sorted, mock: true });
}

/** GET /metrics — số liệu MẪU trên tập test 2022–2025 (số mẫu theo lớp khớp roadmap A4). */
export async function getMetrics(): Promise<Metrics> {
  const cm: Record<number, number[][]> = {
    1: [[31, 10, 1], [28, 290, 57], [2, 40, 126]],
    2: [[26, 14, 2], [40, 259, 72], [4, 58, 110]],
    3: [[20, 19, 3], [52, 238, 86], [8, 70, 89]],
  };
  const horizons = [1, 2, 3].map((h) => {
    const m = cm[h];
    const recall = m.map((row, k) => row[k] / row.reduce((s, x) => s + x, 0));
    return { h, confusion: m, recall, balanced_accuracy: recall.reduce((s, x) => s + x, 0) / 3 };
  });
  const baselines = [
    { model: "Climatology", ba: [0.36, 0.36, 0.36] },
    { model: "Persistence", ba: [0.62, 0.48, 0.4] },
  ];
  return delay({ split: "test 2022-01 đến 2025-09", classes: ["Hạn", "Bình thường", "Ẩm"],
                 target: 0.6, horizons, baselines, mock: true });
}

/** GET /recommendations?station=&crop= */
export async function getRecommendations({ station, month = latestMonth, crop = null }: { station: StationId; month?: string; crop?: string | null }): Promise<Recommendations> {
  const [fc, risk] = await Promise.all([getForecast({ station, month }), getSalinityRisk({ month })]);
  let actions = rules({ station, month, fc, risk: risk.items.find((x) => x.station === station)! });
  if (crop) actions = actions.filter((a) => a.crop === crop || a.crop === "domestic");
  return { station, month, crops: agri.provinces[station] ?? [], actions, mock: true };
}

/** POST /chat — trả lời mẫu, chưa nối RAG. */
export async function chat({ message, station, month = latestMonth }: { message: string; station: StationId; month?: string }): Promise<ChatReply> {
  const fc = await getForecast({ station, month });
  const name = STATION_BY_ID[station]?.name ?? station;
  const h1 = fc.horizons[0];
  const text =
    `[Trả lời mẫu — RAG chưa kết nối] Bạn hỏi: “${message}”.\n` +
    `Tại ${name}, dự báo SPEI-3 tháng ${h1.target} khoảng ${h1.q50.toFixed(2).replace(".", ",")} ` +
    `(xác suất hạn ${(h1.probs.drought * 100).toFixed(0)}%). ` +
    "Khi có kho tài liệu (D1–D4), câu trả lời sẽ được sinh từ đoạn văn truy hồi và kèm trích dẫn.";
  return new Promise((r) => setTimeout(() => r({
    answer: text,
    sources: [{ title: "Hồ sơ nông nghiệp tỉnh", source: "data/external/agri_profile.yaml", note: "giá trị tham khảo" }],
    mock: true,
  }), 500));
}
