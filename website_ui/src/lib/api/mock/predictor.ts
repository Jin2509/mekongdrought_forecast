// Mô hình tuyến tính GIẢ LẬP để giao diện có số liệu hợp lý; sẽ được thay bằng kết quả giai đoạn B.
import type { StationId } from "../types";
import { regional, series, zOf } from "./dataset";

// CDF chuẩn (Abramowitz–Stegun 7.1.26)
function phi(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t
    + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

// ------------------------------------------------------------------ mô hình giả lập (tuyến tính)
// mu_h = base + Σ coef[f][h] · x_f ; SHAP của f = coef[f][h] · x_f (đúng với mô hình tuyến tính).
export const BASE = 0.06;
const SIGMA: Record<number, number> = { 1: 0.55, 2: 0.75, 3: 0.85 };
const MODEL = [
  { f: "spei3", label: "SPEI-3 tháng t", kind: "z", coef: [0.62, 0.38, 0.2] },
  { f: "spei6", label: "SPEI-6 tháng t", kind: "z", coef: [0.1, 0.15, 0.15] },
  { f: "spei1", label: "SPEI-1 tháng t", kind: "z", coef: [0.12, 0.05, 0.02] },
  { f: "oni_lag2", label: "ONI (trễ 2 tháng)", kind: "regional", coef: [-0.1, -0.18, -0.25] },
  { f: "dmi_lag1", label: "DMI (trễ 1 tháng)", kind: "regional", coef: [-0.05, -0.08, -0.1] },
  { f: "q_TC_anom", label: "Dị thường lưu lượng Tân Châu", kind: "regional", coef: [0.08, 0.1, 0.1] },
  { f: "D", label: "Cân bằng nước P − ET0", kind: "z", coef: [0.06, 0.05, 0.03] },
  { f: "sm_0_7", label: "Dị thường ẩm đất 0–7 cm", kind: "z", coef: [0.05, 0.04, 0.03] },
  { f: "tmax_mean", label: "Tmax trung bình", kind: "z", coef: [-0.04, -0.04, -0.03] },
  { f: "easterly_wind", label: "Gió chướng", kind: "z", coef: [-0.02, -0.03, -0.03] },
];

function inputs(id: StationId, i: number) {
  return MODEL.map((m) => {
    const raw = m.kind === "regional" ? regional[m.f][i] : series[id][m.f][i];
    const x = m.kind === "regional" ? raw ?? 0 : zOf(id, m.f, i);
    return { ...m, raw, x };
  });
}

export function predictOne(id: StationId, i: number, h: number) {
  const xs = inputs(id, i);
  const contrib = xs.map((m) => ({ feature: m.f, label: m.label, raw: m.raw, shap: m.coef[h - 1] * m.x }));
  const mu = BASE + contrib.reduce((s, c) => s + c.shap, 0);
  const sd = SIGMA[h];
  const pD = phi((-1 - mu) / sd);
  const pW = 1 - phi((1 - mu) / sd);
  return { mu, sd, contrib, probs: { drought: pD, normal: 1 - pD - pW, wet: pW } };
}
