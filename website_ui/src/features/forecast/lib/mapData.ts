// Hình học bản đồ đã chiếu sẵn, do `npm run geo` sinh ra.
import delta from "@/data/map/delta.json";
import type { Level } from "@/lib/domain/stations";

export interface MapUnit {
  id: string;
  name: string;
  d: string;
  label: number[];
}

export const MAP = delta;
export const MAP_LAYERS: Record<Level, MapUnit[]> = { "13": delta.units13, "6": delta.units6 };
