import type { Forecast, Horizon, SalinityRisk } from "@/lib/api/types";
import type { Unit } from "@/lib/domain/stations";
import type { ForecastParams } from "../../../types";

export interface DetailPanelProps {
  unit: Unit;
  params: ForecastParams;
  forecasts: Record<string, Forecast>;
  risk: SalinityRisk;
  onHorizonChange: (h: Horizon) => void;
  onClose: () => void;
}
