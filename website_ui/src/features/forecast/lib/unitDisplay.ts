import { MapLayer } from "@/lib/domain/enums";
import { droughtLevelOf, OFF_SEASON_COLOR, SALINITY_LEVEL_COLORS, speiColor } from "@/lib/domain/scales";
import { formatNumber, formatPercent } from "@/lib/utils/format";
import { DROUGHT_LEVEL_LABELS, OFF_SEASON_LABEL, SALINITY_LEVEL_LABELS } from "@/locales/vi";
import type { UnitValue } from "../types";

/** Map fill of a unit: continuous SPEI ramp for drought, one of three level colours for salinity. */
export function unitFill(layer: MapLayer, value?: UnitValue): string {
  if (layer === MapLayer.Drought && value?.drought) return speiColor(value.drought.q50);
  if (layer === MapLayer.Salinity && value?.salinity?.isDrySeason) return SALINITY_LEVEL_COLORS[value.salinity.level];
  return OFF_SEASON_COLOR;
}

/** Number printed under the unit name on the map, with one decimal. */
export function unitFigure(layer: MapLayer, value?: UnitValue): string {
  if (layer === MapLayer.Drought && value?.drought) return formatNumber(value.drought.q50, 1);
  if (layer === MapLayer.Salinity && value?.salinity) return value.salinity.isDrySeason ? formatNumber(value.salinity.sri, 1) : "–";
  return "";
}

/** Sentence read by screen readers for a map unit. */
export function describeUnit(name: string, layer: MapLayer, value?: UnitValue): string {
  if (layer === MapLayer.Drought && value?.drought) {
    const { q50, probs } = value.drought;
    return `${name}: ${DROUGHT_LEVEL_LABELS[droughtLevelOf(q50)]}, SPEI-3 ${formatNumber(q50)}, xác suất hạn ${formatPercent(probs.drought)}`;
  }
  if (layer === MapLayer.Salinity && value?.salinity) {
    const { isDrySeason, level } = value.salinity;
    return `${name}: nguy cơ mặn ${isDrySeason ? SALINITY_LEVEL_LABELS[level] : OFF_SEASON_LABEL.toLowerCase()}`;
  }
  return name;
}

/** SPEI-3 range mapped onto severity 0–1: 0.5 or wetter is 0, −2.5 or drier is 1. */
const SPEI_SEVERITY_RANGE: readonly [number, number] = [0.5, -2.5];
/** SRI range mapped onto severity 0–1 during the dry season. */
const SRI_SEVERITY_RANGE: readonly [number, number] = [-0.5, 1.5];

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * How severe a unit is on the current layer, from 0 (no concern) to 1 (most severe), used for the block height
 * in the 3D view. Drought scales linearly from SPEI-3 0.5 down to −2.5; salinity scales linearly with SRI from
 * −0.5 to 1.5 and is 0 outside the dry season.
 */
export function unitSeverity(layer: MapLayer, value?: UnitValue): number {
  if (layer === MapLayer.Drought && value?.drought) {
    const [none, worst] = SPEI_SEVERITY_RANGE;
    return clamp01((none - value.drought.q50) / (none - worst));
  }
  if (layer === MapLayer.Salinity && value?.salinity?.isDrySeason) {
    const [none, worst] = SRI_SEVERITY_RANGE;
    return clamp01((value.salinity.sri - none) / (worst - none));
  }
  return 0;
}
