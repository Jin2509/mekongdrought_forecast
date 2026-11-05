// Hợp đồng dữ liệu giữa giao diện và API (roadmap E2). FastAPI phải trả đúng các dạng này.
export type StationId = string;
export type SriLevel = "low" | "medium" | "high";
export type Horizon = 1 | 2 | 3;

export interface Station {
  id: StationId;
  name: string;
  province2025: string;
  lat: number;
  lon: number;
  coastal: 0 | 1;
}

export interface ClassProbs {
  drought: number;
  normal: number;
  wet: number;
}

export interface ForecastHorizon {
  h: number;
  target: string;
  q50: number;
  q10: number;
  q90: number;
  probs: ClassProbs;
  cls: 0 | 1 | 2;
  observed: number | null;
}

export interface Forecast {
  station: StationId;
  issued: string;
  horizons: ForecastHorizon[];
  mock?: boolean;
}

export interface History {
  station: StationId;
  months: string[];
  spei3: (number | null)[];
  q_TC_anom: (number | null)[];
  q_KR_anom: (number | null)[];
  [series: string]: unknown;
}

export interface SriParts {
  flow: number;
  drought: number;
  wind: number;
  tide: number;
}

export interface SalinityHorizon {
  h: number;
  target: string;
  sri: number;
  parts: SriParts;
  factor: number;
  dry: boolean;
  level: SriLevel;
}

export interface SriThresholds {
  p60: number;
  p85: number;
  n: number;
}

export interface SalinityRisk {
  month: string;
  thresholds: SriThresholds;
  labels: Record<keyof SriParts, string>;
  items: { station: StationId; horizons: SalinityHorizon[] }[];
  mock?: boolean;
}

export interface ShapValue {
  feature: string;
  label: string;
  raw: number | null;
  shap: number;
}

export interface Explanation {
  station: StationId;
  h: number;
  month: string;
  base: number;
  prediction: number;
  values: ShapValue[];
  mock?: boolean;
}

export interface HorizonMetrics {
  h: number;
  confusion: number[][];
  recall: number[];
  balanced_accuracy: number;
}

export interface Metrics {
  split: string;
  classes: string[];
  target: number;
  horizons: HorizonMetrics[];
  baselines: { model: string; ba: number[] }[];
  mock?: boolean;
}

export interface Source {
  title: string;
  source: string;
  note?: string;
}

export interface Action {
  id: number;
  priority: 1 | 2 | 3;
  crop?: string;
  cropName: string;
  title: string;
  why: string;
  explanation: string | null;
  sources: Source[];
}

export interface Recommendations {
  station: StationId;
  month: string;
  crops: string[];
  actions: Action[];
  mock?: boolean;
}

export interface ChatReply {
  answer: string;
  sources: Source[];
  mock?: boolean;
}

export interface Api {
  getForecast(p: { station: StationId; month?: string }): Promise<Forecast>;
  getHistory(p: { station: StationId; from?: string; to?: string }): Promise<History>;
  getSalinityRisk(p: { month?: string }): Promise<SalinityRisk>;
  getExplain(p: { station: StationId; h?: number; month?: string }): Promise<Explanation>;
  getMetrics(): Promise<Metrics>;
  getRecommendations(p: { station: StationId; month?: string; crop?: string | null }): Promise<Recommendations>;
  chat(p: { message: string; station: StationId; month?: string }): Promise<ChatReply>;
}
