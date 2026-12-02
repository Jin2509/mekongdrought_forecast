import type { ForecastHorizon, Horizon } from "@/lib/api/types";
import type { UnitDrought, UnitSalinity } from "./lib/aggregate";
import type { BoundaryLevel, MapLayer } from "@/lib/domain/enums";

/** Everything the forecast page shows, kept in the URL so a shared link reproduces the same view. */
export interface ForecastParams {
  month: string;
  h: Horizon;
  layer: MapLayer;
  level: BoundaryLevel;
  unitId?: string;
}

export type UpdateParams = (patch: Partial<ForecastParams>) => void;

export interface UnitValue {
  drought?: UnitDrought;
  salinity?: UnitSalinity;
}

export type UnitValues = Record<string, UnitValue>;

export interface UnitForecast {
  horizons: Pick<ForecastHorizon, "h" | "target" | "q50" | "q10" | "q90" | "probs" | "observed">[];
}
