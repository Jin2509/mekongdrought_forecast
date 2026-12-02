import type { ClassProbs, Forecast, SalinityRisk, SriParts } from "@/lib/api/types";
import { mean } from "@/lib/utils/math";
import type { SalinityLevel } from "@/lib/domain/enums";
import { sriLevel } from "@/lib/domain/sri";
import type { Unit } from "@/lib/domain/stations";

export interface UnitDrought {
  target: string;
  q50: number;
  q10: number;
  q90: number;
  probs: ClassProbs;
}

export interface UnitSalinity {
  target: string;
  sri: number;
  parts: SriParts;
  isDrySeason: boolean;
  level: SalinityLevel;
}

const average = (values: number[]): number => mean(values) ?? 0;

/**
 * Drought forecast of a display unit at horizon `h` (1–3 months ahead).
 * A legacy province has one station; a merged 2025 province averages the SPEI quantiles
 * and class probabilities of its member stations with equal weights.
 */
export function unitDrought(unit: Unit, forecasts: Record<string, Forecast>, h: number): UnitDrought | undefined {
  const horizons = unit.members.flatMap((id) => forecasts[id]?.horizons[h - 1] ?? []);
  if (!horizons.length) return undefined;
  return {
    target: horizons[0].target,
    q50: average(horizons.map((x) => x.q50)),
    q10: average(horizons.map((x) => x.q10)),
    q90: average(horizons.map((x) => x.q90)),
    probs: {
      drought: average(horizons.map((x) => x.probs.drought)),
      normal: average(horizons.map((x) => x.probs.normal)),
      wet: average(horizons.map((x) => x.probs.wet)),
    },
  };
}

/**
 * Salinity risk of a display unit at horizon `h`: SRI and each component are averaged across member
 * stations, then the averaged SRI is re-classified with the shared thresholds (see `sriLevel`).
 */
export function unitSalinity(unit: Unit, risk: SalinityRisk, h: number): UnitSalinity | undefined {
  const horizons = unit.members.flatMap((id) => risk.items.find((x) => x.station === id)?.horizons[h - 1] ?? []);
  if (!horizons.length) return undefined;
  const parts: SriParts = {
    flow: average(horizons.map((r) => r.parts.flow)),
    drought: average(horizons.map((r) => r.parts.drought)),
    wind: average(horizons.map((r) => r.parts.wind)),
    tide: average(horizons.map((r) => r.parts.tide)),
  };
  const sri = average(horizons.map((r) => r.sri));
  const isDrySeason = horizons[0].dry;
  return { target: horizons[0].target, sri, parts, isDrySeason, level: sriLevel(sri, isDrySeason, risk.thresholds) };
}
