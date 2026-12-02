import { AXIS, decimalAxisLabel, GRID, LINE_POINTER, formatValue, SPLIT, TOOLTIP, VALUE_AXIS, ZERO_LINE } from "@/components/charts/theme";
import type { History } from "@/lib/api/types";
import { formatMonth } from "@/lib/utils/format";

/** Series colours for Tan Chau and Kratie, in that order. */
export const FLOW_COLORS: readonly [string, string] = ["#0b7f95", "#8a5cc2"];
const COLORS = FLOW_COLORS;

/**
 * Monthly-standardised discharge anomalies (z-scores) at Tan Chau and Kratie. Both lines usually end close
 * together, so the chart relies on an HTML key instead of end-of-line labels.
 */
export function flowOption(h: History): object {
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: LINE_POINTER, valueFormatter: formatValue },
    legend: { show: false },
    grid: { ...GRID, top: 14, right: 14 },
    xAxis: { type: "category", data: h.months.map(formatMonth), boundaryGap: false, ...AXIS },
    yAxis: { type: "value", ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    dataZoom: [{ type: "inside" }],
    series: [
      {
        name: "Tân Châu", type: "line", showSymbol: false, data: h.q_TC_anom, lineStyle: { width: 1.75 }, itemStyle: { color: COLORS[0] },
        markLine: {
          symbol: "none", silent: true, label: { show: false }, data: [{ yAxis: 0 }],
          lineStyle: { color: ZERO_LINE, type: "solid", width: 1 },
        },
      },
      {
        name: "Kratie", type: "line", showSymbol: false, data: h.q_KR_anom, lineStyle: { width: 1.75 }, itemStyle: { color: COLORS[1] },
      },
    ],
  };
}
