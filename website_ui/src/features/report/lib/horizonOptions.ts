import type { SegmentedOption } from "@/components/ui/Segmented";
import { HORIZONS } from "../constants";
import type { Horizon } from "../types";

export type HorizonKey = "1" | "2" | "3";

/** Segmented options for choosing a lead time; Segmented values are strings, so horizons are keyed as text. */
export const HORIZON_OPTIONS: SegmentedOption<HorizonKey>[] = HORIZONS.map((h) => ({
  value: toHorizonKey(h), label: `Trước ${h} tháng`,
}));

export function toHorizonKey(h: Horizon): HorizonKey {
  return h === 1 ? "1" : h === 2 ? "2" : "3";
}

export function fromHorizonKey(key: HorizonKey): Horizon {
  return key === "1" ? 1 : key === "2" ? 2 : 3;
}
