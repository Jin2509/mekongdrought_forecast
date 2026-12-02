import type { BoundaryLevel, MapLayer } from "@/lib/domain/enums";
import type { UnitValues } from "../../../types";

/** Space in pixels covered by overlays on the right (side panel) and bottom (timeline) edges of the map. */
export interface MapInset {
  right: number;
  bottom: number;
}

export interface DeltaMapProps {
  level: BoundaryLevel;
  layer: MapLayer;
  values?: UnitValues;
  selectedId?: string;
  inset: MapInset;
  onSelect: (id: string) => void;
}
