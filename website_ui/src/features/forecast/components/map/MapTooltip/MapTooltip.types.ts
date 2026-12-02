import type { MapLayer } from "@/lib/domain/enums";
import type { UnitValue } from "../../../types";

export interface MapTooltipProps {
  name: string;
  layer: MapLayer;
  value?: UnitValue;
  x: number;
  y: number;
  isFlipped: boolean;
}
