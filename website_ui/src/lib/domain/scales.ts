import { DroughtLevel, ForecastClass, SalinityLevel } from "./enums";

/** Display order of the three forecast classes. */
export const FORECAST_CLASSES: readonly ForecastClass[] = [ForecastClass.Drought, ForecastClass.Normal, ForecastClass.Wet];

export const FORECAST_CLASS_COLORS: Readonly<Record<ForecastClass, string>> = {
  [ForecastClass.Drought]: "#d9481c",
  [ForecastClass.Normal]: "#c9ced4",
  [ForecastClass.Wet]: "#3a86c8",
};

/** Display order of salinity levels, most severe first. */
export const SALINITY_LEVELS_DESCENDING: readonly SalinityLevel[] = [SalinityLevel.High, SalinityLevel.Medium, SalinityLevel.Low];

export const SALINITY_LEVEL_COLORS: Readonly<Record<SalinityLevel, string>> = {
  [SalinityLevel.Low]: "#a8d5ba",
  [SalinityLevel.Medium]: "#f5b83d",
  [SalinityLevel.High]: "#d6402b",
};

/** Text drawn on a level swatch: dark on light fills, white on dark fills (U.S. Drought Monitor guidance). */
export const SALINITY_LEVEL_TEXT_COLORS: Readonly<Record<SalinityLevel, string>> = {
  [SalinityLevel.Low]: "#0f1b24",
  [SalinityLevel.Medium]: "#0f1b24",
  [SalinityLevel.High]: "#ffffff",
};

/** Fill for units outside the dry season, where SRI is not computed. */
export const OFF_SEASON_COLOR = "#e4e7eb";

/**
 * Upper SPEI-3 bound of each drought level, driest first (McKee et al. 1993):
 * extreme ≤ −2, severe ≤ −1.5, moderate ≤ −1, normal < 1, wet ≥ 1.
 */
export const DROUGHT_LEVEL_THRESHOLDS: readonly { level: DroughtLevel; max: number }[] = [
  { level: DroughtLevel.Extreme, max: -2 },
  { level: DroughtLevel.Severe, max: -1.5 },
  { level: DroughtLevel.Moderate, max: -1 },
  { level: DroughtLevel.Normal, max: 1 },
  { level: DroughtLevel.Wet, max: Infinity },
];

/** Representative swatch per level, following the U.S. Drought Monitor and EDO warm-colour convention. */
export const DROUGHT_LEVEL_COLORS: Readonly<Record<DroughtLevel, string>> = {
  [DroughtLevel.Extreme]: "#8e1b14",
  [DroughtLevel.Severe]: "#d9481c",
  [DroughtLevel.Moderate]: "#f7a541",
  [DroughtLevel.Normal]: "#f1efe9",
  [DroughtLevel.Wet]: "#3a86c8",
};

export const DROUGHT_LEVEL_TEXT_COLORS: Readonly<Record<DroughtLevel, string>> = {
  [DroughtLevel.Extreme]: "#ffffff",
  [DroughtLevel.Severe]: "#ffffff",
  [DroughtLevel.Moderate]: "#0f1b24",
  [DroughtLevel.Normal]: "#0f1b24",
  [DroughtLevel.Wet]: "#ffffff",
};

/**
 * Classifies a SPEI-3 value. Bounds are inclusive (≤) except the normal/wet boundary,
 * where 1 itself counts as wet.
 */
export function droughtLevelOf(spei: number): DroughtLevel {
  for (const { level, max } of DROUGHT_LEVEL_THRESHOLDS) {
    if (max === 1 ? spei < max : spei <= max) return level;
  }
  return DroughtLevel.Wet;
}

/**
 * Anchor stops of the continuous SPEI map ramp as [SPEI value, colour].
 * Each class keeps its own hue so the ramp still reads as the five levels above.
 */
export const SPEI_RAMP: readonly (readonly [number, string])[] = [
  [-2.5, "#6b120d"],
  [-2, "#8e1b14"],
  [-1.75, "#c23a1a"],
  [-1.5, "#d9481c"],
  [-1.25, "#f08a32"],
  [-1, "#f9c56b"],
  [-0.999, "#f6e7c4"],
  [0, "#f4f3ef"],
  [0.999, "#d6e6f2"],
  [1, "#9cc6e6"],
  [1.5, "#5c9fd4"],
  [2.5, "#1f5f9e"],
];

/** SPEI range covered by `SPEI_RAMP`; values outside are clamped to the end colours. */
export const SPEI_DOMAIN: readonly [number, number] = [-2.5, 2.5];

const toRgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]): string => `#${rgb.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`;

/** Continuous map colour for a SPEI value: linear RGB interpolation between the two nearest `SPEI_RAMP` stops. */
export function speiColor(spei: number): string {
  const first = SPEI_RAMP[0];
  const last = SPEI_RAMP[SPEI_RAMP.length - 1];
  if (spei <= first[0]) return first[1];
  if (spei >= last[0]) return last[1];
  const upper = SPEI_RAMP.findIndex(([x]) => x >= spei);
  const [x0, c0] = SPEI_RAMP[upper - 1];
  const [x1, c1] = SPEI_RAMP[upper];
  const t = (spei - x0) / (x1 - x0);
  const from = toRgb(c0);
  const to = toRgb(c1);
  return toHex(from.map((channel, k) => channel + (to[k] - channel) * t));
}

/** Class of the drought model's `cls` field: 0 drought, 1 normal, 2 wet (order of `FORECAST_CLASSES`). */
export const FORECAST_CLASS_BY_INDEX: Readonly<Record<0 | 1 | 2, ForecastClass>> = {
  0: ForecastClass.Drought,
  1: ForecastClass.Normal,
  2: ForecastClass.Wet,
};

/**
 * Class of an observed SPEI-3 value with the model's label boundaries (`forecasting.common.classes`):
 * drought at or below -1, wet at or above 1, normal in between.
 */
export function forecastClassOf(spei: number): ForecastClass {
  if (spei <= -1) return ForecastClass.Drought;
  if (spei >= 1) return ForecastClass.Wet;
  return ForecastClass.Normal;
}
