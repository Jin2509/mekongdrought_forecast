// Nạp dữ liệu lịch sử thật đã xuất từ dataset_monthly_full.csv (scripts/build-data.ts).
import agriFile from "@/data/agri.json";
import historyFile from "@/data/history.json";
import statsFile from "@/data/stats.json";
import type { StationId } from "../types";

export type Series = (number | null)[];
export const { months } = historyFile as { months: string[] };
export const series = historyFile.stations as unknown as Record<string, Record<string, Series>>;
export const regional = historyFile.regional as unknown as Record<string, Series>;
const Z = statsFile.z as unknown as Record<string, Record<string, { mean: number[]; std: number[] }>>;
export const SRI_THRESHOLDS = statsFile.sriThresholds;
export const agri = agriFile as unknown as {
  salinity_tolerance: Record<string, { name: string; min_safe?: number; damage?: number; optimal_low?: number; optimal_high?: number }>;
  provinces: Record<string, string[]>;
};

export const monthIndex = (m: string) => months.indexOf(m);
export const calMonth = (m: string) => Number(m.slice(5));
export const latestMonth = months[months.length - 1];

export function zOf(id: StationId, v: string, i: number) {
  const x = series[id][v][i];
  if (x === null || x === undefined) return 0;
  const m = calMonth(months[i]) - 1;
  return (x - Z[id][v].mean[m]) / Z[id][v].std[m];
}
