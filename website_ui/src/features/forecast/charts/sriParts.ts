import { AXIS, decimalAxisLabel, INK2, formatValue, SHADOW_POINTER, SPLIT, TOOLTIP } from "@/components/charts/theme";
import type { SriParts } from "@/lib/api/types";
import type { UnitSalinity } from "../lib/aggregate";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_COLORS } from "@/lib/domain/scales";
import { formatNumber } from "@/lib/utils/format";

/**
 * The four weighted SRI components (see `sriComponents`) as diverging bars. Components are in SRI units and
 * sum to the total; positive values raise salinity risk and use the drought colour.
 */
export function sriPartsOption(salinity: UnitSalinity, labels: Record<keyof SriParts, string>): object {
  const keys = Object.keys(salinity.parts) as (keyof SriParts)[];
  const limit = Math.max(0.1, ...keys.map((k) => Math.abs(salinity.parts[k]))) * 1.5;
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: formatValue },
    grid: { left: 4, right: 8, top: 8, bottom: 22, containLabel: true },
    xAxis: { type: "value", min: -limit, max: limit, splitNumber: 2, ...AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    yAxis: { type: "category", data: keys.map((k) => labels[k]), inverse: true, ...AXIS, axisLabel: { color: INK2, fontSize: 11.5 } },
    series: [{
      type: "bar", barWidth: "55%",
      data: keys.map((k) => {
        const value = salinity.parts[k];
        const isRaisingRisk = value >= 0;
        return {
          value,
          itemStyle: {
            color: FORECAST_CLASS_COLORS[isRaisingRisk ? ForecastClass.Drought : ForecastClass.Wet],
            borderRadius: value < 0 ? [2, 0, 0, 2] : [0, 2, 2, 0],
          },
          label: { position: value < 0 ? "left" : "right" },
        };
      }),
      label: { show: true, formatter: (p: { value: number }) => formatNumber(p.value), fontSize: 11, color: INK2 },
    }],
  };
}
