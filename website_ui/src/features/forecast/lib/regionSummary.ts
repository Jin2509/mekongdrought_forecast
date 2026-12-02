import { MapLayer, SalinityLevel } from "@/lib/domain/enums";
import type { Unit } from "@/lib/domain/stations";
import type { UnitValues } from "../types";

/** SPEI-3 at or below this value counts as a drought forecast in the regional headline. */
const DROUGHT_HEADLINE_THRESHOLD = -1;

export interface RegionSummary {
  rows: Unit[];
  headline: string;
}

const salinityRank = (values: UnitValues, id: string): number => {
  const salinity = values[id]?.salinity;
  return salinity?.isDrySeason ? salinity.sri : -Infinity;
};

/**
 * Sorts units from most to least severe and writes the regional headline. Drought counts units with a
 * median SPEI-3 ≤ −1; salinity counts units at medium risk or above during the dry season.
 */
export function summarizeRegion(units: Unit[], values: UnitValues, layer: MapLayer): RegionSummary {
  const isDrought = layer === MapLayer.Drought;
  const rows = [...units].sort((a, b) => isDrought
    ? (values[a.id]?.drought?.q50 ?? 0) - (values[b.id]?.drought?.q50 ?? 0)
    : salinityRank(values, b.id) - salinityRank(values, a.id));
  const flagged = units.filter((u) => {
    const value = values[u.id];
    return isDrought
      ? (value?.drought?.q50 ?? 0) <= DROUGHT_HEADLINE_THRESHOLD
      : Boolean(value?.salinity?.isDrySeason && value.salinity.level !== SalinityLevel.Low);
  }).length;
  const isOffSeason = !isDrought && units.every((u) => !values[u.id]?.salinity?.isDrySeason);

  let headline: string;
  if (isOffSeason) headline = "Ngoài mùa khô, chưa tính nguy cơ mặn";
  else if (flagged === 0) headline = isDrought ? "Chưa tỉnh nào được dự báo hạn" : "Nguy cơ mặn ở mức thấp toàn vùng";
  else if (isDrought) headline = `${flagged}/${units.length} tỉnh được dự báo hạn`;
  else headline = `${flagged}/${units.length} tỉnh có nguy cơ mặn từ trung bình trở lên`;

  return { rows, headline };
}
