import type { SriParts, SriThresholds } from "@/lib/api/types";
import { SalinityLevel } from "./enums";

/** Weights of the four SRI components; they sum to 1. */
export const SRI_WEIGHTS: Readonly<SriParts> = { flow: 0.4, drought: 0.3, wind: 0.2, tide: 0.1 };

/** The Mekong Delta wet season runs from June to November; SRI is defined as 0 in these months. */
export function isWetSeason(calendarMonth: number): boolean {
  return calendarMonth >= 6 && calendarMonth <= 11;
}

export interface SriInput {
  /** Monthly-standardised Tan Chau discharge anomaly (z-score). */
  qTC: number | null;
  /** SPEI-3 at the target month (dimensionless). */
  spei3: number | null;
  /** Monthly-standardised north-east monsoon wind (z-score). */
  windZ: number | null;
  /** Monthly-standardised maximum tidal amplitude (z-score). */
  tideZ: number | null;
  /** 1 for coastal provinces, 0 for inland. */
  coastal: number;
  /** Calendar month of the target, 1–12. */
  month: number;
}

export interface SriResult {
  parts: SriParts;
  total: number;
  factor: number;
  dry: boolean;
}

/**
 * Rule-based salinity risk index used by the threshold script:
 *
 *   SRI = zoneFactor × [0.4·(−z(qTC)) + 0.3·(−SPEI3) + 0.2·z(wind) + 0.1·z(tide)]
 *
 * zoneFactor is 1 for coastal and 0.5 for inland provinces. Missing inputs count as 0,
 * and every component is 0 outside the dry season.
 */
export function sriComponents({ qTC, spei3, windZ, tideZ, coastal, month }: SriInput): SriResult {
  const factor = coastal ? 1 : 0.5;
  const dry = !isWetSeason(month);
  const k = dry ? factor : 0;
  const parts: SriParts = {
    flow: k * SRI_WEIGHTS.flow * -(qTC ?? 0),
    drought: k * SRI_WEIGHTS.drought * -(spei3 ?? 0),
    wind: k * SRI_WEIGHTS.wind * (windZ ?? 0),
    tide: k * SRI_WEIGHTS.tide * (tideZ ?? 0),
  };
  const total = parts.flow + parts.drought + parts.wind + parts.tide;
  return { parts, total, factor, dry };
}

/**
 * Classifies an SRI value against thresholds fitted on dry-season training data:
 * high above the 85th percentile, medium from the 60th percentile, low otherwise and always low off-season.
 */
export function sriLevel(total: number, dry: boolean, thresholds: Pick<SriThresholds, "p60" | "p85">): SalinityLevel {
  if (!dry) return SalinityLevel.Low;
  if (total > thresholds.p85) return SalinityLevel.High;
  if (total >= thresholds.p60) return SalinityLevel.Medium;
  return SalinityLevel.Low;
}
