import { INK4, LEGEND, SPLIT, TOOLTIP, VALUE_AXIS, decimalAxisLabel } from "@/components/charts/theme";
import { formatNumber } from "@/lib/utils/format";
import { HORIZON_COLORS } from "../constants";
import type { RocCurve } from "@/lib/api/types";
import type { Horizon } from "../types";

export interface RocSeries {
  h: Horizon;
  curve: RocCurve;
}

/**
 * ROC curves of the drought class: false-alarm rate (share of non-drought rows warned) against detection rate
 * (share of drought rows warned) as the threshold on P(drought) moves, one line per lead time, with the chance
 * diagonal. The legend carries the area under each curve.
 */
export function rocOption(series: RocSeries[]): object {
  const name = (s: RocSeries) => `Trước ${s.h} tháng · AUC ${formatNumber(s.curve.auc)}`;
  return {
    tooltip: {
      ...TOOLTIP, trigger: "item",
      formatter: (p: { seriesName: string; value: [number, number] }) =>
        `${p.seriesName}<br/>Báo động giả: ${formatNumber(p.value[0])}<br/>Bắt được hạn: ${formatNumber(p.value[1])}`,
    },
    legend: { ...LEGEND, data: series.map(name) },
    grid: { left: 44, right: 16, top: 40, bottom: 44 },
    xAxis: {
      type: "value", min: 0, max: 1, name: "Tỉ lệ báo động giả (1 − độ đặc hiệu)", nameLocation: "middle", nameGap: 28,
      nameTextStyle: { color: INK4, fontSize: 11 }, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1),
    },
    yAxis: {
      type: "value", min: 0, max: 1, name: "Tỉ lệ bắt được hạn (recall)", nameLocation: "middle", nameGap: 32,
      nameTextStyle: { color: INK4, fontSize: 11 }, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1),
    },
    series: [
      ...series.map((s) => ({
        name: name(s), type: "line", showSymbol: false, symbolSize: 8, step: false, data: s.curve.points,
        lineStyle: { width: 2, color: HORIZON_COLORS[s.h] }, itemStyle: { color: HORIZON_COLORS[s.h] },
        emphasis: { focus: "series" },
      })),
      {
        name: "Ngẫu nhiên", type: "line", silent: true, showSymbol: false, tooltip: { show: false },
        data: [[0, 0], [1, 1]], lineStyle: { color: INK4, type: "dashed", width: 1 },
      },
    ],
  };
}
