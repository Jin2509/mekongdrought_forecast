/**
 * Data contract between the web app and the forecast API. The FastAPI backend must return exactly these shapes.
 * Field names mirror the API and therefore keep `null` for missing values.
 */
import type { SalinityLevel } from "@/lib/domain/enums";

export type StationId = string;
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
  level: SalinityLevel;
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
}

export interface SearchConfig {
  h: number;
  c: number;
  w: number;
  oofBa: number;
  trainBa: number;
  gap: number;
  isSelected: boolean;
}

export interface OofScores {
  ba: number;
  ci95: number[];
  accuracy: number;
}

export interface TestScores {
  n: number;
  accuracy: number;
  ba: number;
  ci95: number[];
  pod: number;
  far: number;
  csi: number;
  hss: number;
  persistenceBa: number;
  climatologyBa: number;
  baGainCi95: number[];
  confusion: number[][];
  recall: number[];
}

/** Cross-entropy -mean log p(true class) of the final probabilities; lower is better. */
export interface LogLoss {
  oof: number;
  test: number;
  climatology: number;
  uniform: number;
}

export interface TrainingSummary {
  ffnnWeight: number;
  /** Training loss of the neural network per epoch; empty when the horizon uses logistic regression only. */
  lossCurve: number[];
  logitIterations: number[];
  logLoss: LogLoss;
}

export interface RocCurve {
  points: number[][];
  auc: number;
  positives: number;
  negatives: number;
}

/** Forecast SPEI-3 (median) against observed SPEI-3 on the test split, with Persistence for comparison. */
export interface SpeiStationScores {
  station: StationId;
  r: number | null;
  rmse: number | null;
  bias: number | null;
  coverage: number | null;
  hitRate: number | null;
  persistenceR: number | null;
  persistenceRmse: number | null;
}

export interface SpeiScores {
  r: number | null;
  rmse: number | null;
  bias: number | null;
  coverage: number | null;
  hitRate: number | null;
  persistenceR: number | null;
  persistenceRmse: number | null;
  stations: SpeiStationScores[];
}

export interface HorizonReport {
  h: number;
  oof: OofScores;
  test: TestScores;
  training: TrainingSummary;
  roc: RocCurve;
  spei: SpeiScores;
}

/** One test row: observed SPEI-3 at the target month and the forecast median with its 80% interval. */
export interface SpeiPoint {
  station: StationId;
  h: number;
  target: string;
  split: "test" | "forward";
  observed: number | null;
  q10: number | null;
  q50: number | null;
  q90: number | null;
}

/** One check of the forward run that must pass before its scores are trusted. */
export interface ForwardGate {
  name: string;
  label: string;
  ok: boolean;
  detail: string;
}

/** Scores of the frozen model on issue months after the test split, against newly downloaded SPEI-3. */
export interface ForwardHorizon {
  h: number;
  n: number;
  droughts: number;
  observedMonths: number;
  accuracy: number | null;
  ba: number | null;
  pod: number | null;
  far: number | null;
  r: number | null;
  rmse: number | null;
  coverage: number | null;
  persistenceR: number | null;
  persistenceRmse: number | null;
  persistenceBa: number | null;
}

export interface ForwardReport {
  created: string;
  issueMonths: string[];
  issueWindow: string[];
  observedUntil: string;
  gates: ForwardGate[];
  horizons: ForwardHorizon[];
}

/** Share of coastal province-months at the high salinity-risk level in February to April of one year. */
export interface SriYear {
  year: number;
  n: number;
  highShare: number | null;
  isEvent: boolean;
}

/** Qualitative check of the salinity risk index: dry-season thresholds and the high-risk share per year. */
export interface SalinityReport {
  p60: number | null;
  p85: number | null;
  n: number;
  years: SriYear[];
  events: SriYear[];
}

/** Knowledge base size and retrieval evaluation of the advice chat. */
export interface RagReport {
  mode: string;
  minScore: number | null;
  topK: number;
  documents: number;
  chunks: number;
  facts: number;
  questionsIn: number;
  questionsOut: number;
  hit5: number | null;
  mrr: number | null;
  refusedOut: number;
  falseRefusalIn: number | null;
  citedRate: number | null;
}

export interface AcceptanceGate {
  name: string;
  ok: boolean;
  detail: string;
}

/** Automated acceptance gates of one milestone (W1, W2). */
export interface AcceptanceWeek {
  week: string;
  gates: AcceptanceGate[];
}

/** Evaluation results for the metrics page, rebuilt by the API whenever the files in reports/ change. */
export interface Report {
  salinity: SalinityReport | null;
  rag: RagReport | null;
  acceptance: AcceptanceWeek[];
  updated: string;
  testEnd: string;
  forward: ForwardReport | null;
  testPeriod: string[];
  target: number;
  maxGap: number;
  stations: number;
  features: number;
  search: SearchConfig[];
  horizons: HorizonReport[];
  speiSeries: SpeiPoint[];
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
}

export type ChatStatus =
  | "ok"
  | "no_document"
  | "refused"
  | "no_citation"
  | "truncated"
  | "error"
  | "no_index"
  | "budget";

export interface ChatReply {
  status: ChatStatus;
  answer: string;
  sources: Source[];
}

/** Range of issue months the API has published, oldest and newest, as "YYYY-MM". */
export interface Meta {
  firstIssue: string;
  latest: string;
  /** Last issue month of the pre-registered test split; later months are forward months. */
  testEnd: string;
}

export interface Api {
  getMeta(): Promise<Meta>;
  getForecast(p: { station: StationId; month?: string }): Promise<Forecast>;
  getHistory(p: { station: StationId; from?: string; to?: string }): Promise<History>;
  getSalinityRisk(p: { month?: string }): Promise<SalinityRisk>;
  getExplain(p: { station: StationId; h?: number; month?: string }): Promise<Explanation>;
  getMetrics(): Promise<Metrics>;
  getReport(): Promise<Report>;
  getRecommendations(p: { station: StationId; month?: string; crop?: string | null }): Promise<Recommendations>;
  chat(p: { message: string; station: StationId; month?: string }): Promise<ChatReply>;
}
