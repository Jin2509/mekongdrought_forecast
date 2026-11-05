import type { ForecastHorizon, Horizon } from "@/lib/api/types";
import type { UnitDrought, UnitSalinity } from "@/lib/domain/aggregate";
import type { Level } from "@/lib/domain/stations";

export type Mode = "drought" | "salinity";

export interface ForecastParams {
  month: string;
  h: Horizon;
  mode: Mode;
  level: Level;
  unit: string | null;
}

export type UpdateParams = (patch: Partial<ForecastParams>) => void;

export interface UnitValue {
  d: UnitDrought | null;
  s: UnitSalinity | null;
}
export type UnitValues = Record<string, UnitValue>;

export type UnitForecast = {
  horizons: Pick<ForecastHorizon, "h" | "target" | "q50" | "q10" | "q90" | "probs" | "observed">[];
};
