import { AXIS, AXISLINE, axisDecimal, GRID, LEGEND, num2, SPLIT, TOOLTIP } from "@/components/charts/theme";
import type { History } from "@/lib/api/types";
import { fmtMonth } from "@/lib/utils/format";

const COLORS = ["#0d8aa3", "#7a4fbf"];

/** Dị thường lưu lượng Tân Châu và Kratie. */
export function flowOption(h: History) {
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", valueFormatter: num2 },
    legend: { ...LEGEND },
    grid: GRID,
    xAxis: { type: "category", data: h.months.map(fmtMonth), boundaryGap: false, ...AXIS },
    yAxis: { type: "value", ...AXIS, ...SPLIT, axisLine: { show: false }, axisLabel: axisDecimal(1) },
    dataZoom: [{ type: "inside" }],
    series: [
      {
        name: "Tân Châu", type: "line", showSymbol: false, data: h.q_TC_anom, lineStyle: { width: 2 }, itemStyle: { color: COLORS[0] },
        markLine: { symbol: "none", silent: true, label: { show: false }, data: [{ yAxis: 0 }], lineStyle: { color: AXISLINE, type: "solid" } },
      },
      { name: "Kratie", type: "line", showSymbol: false, data: h.q_KR_anom, lineStyle: { width: 2 }, itemStyle: { color: COLORS[1] } },
    ],
  };
}
