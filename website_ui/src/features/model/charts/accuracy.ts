import { AXIS, axisDecimal, BRAND, GRID, INK2, LEGEND, num2, SHADOW_POINTER, SPLIT, TOOLTIP } from "@/components/charts/theme";
import type { Metrics } from "@/lib/api/types";
import { CLASS_COLORS } from "@/lib/domain/scales";
import { fmtNum } from "@/lib/utils/format";

/** Balanced accuracy theo tầm dự báo, so với baseline và mục tiêu. */
export function accuracyOption(m: Metrics) {
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: num2 },
    legend: { ...LEGEND },
    grid: GRID,
    xAxis: { type: "category", data: m.horizons.map((h) => `Trước ${h.h} tháng`), ...AXIS },
    yAxis: { type: "value", min: 0, max: 1, ...AXIS, ...SPLIT, axisLine: { show: false }, axisLabel: axisDecimal(1) },
    series: [
      {
        name: "Mô hình chọn", type: "bar", barWidth: "20%", barGap: "12%", itemStyle: { color: BRAND, borderRadius: [4, 4, 0, 0] },
        data: m.horizons.map((h) => h.balanced_accuracy),
        label: { show: true, position: "top", formatter: (p: { value: number }) => fmtNum(p.value), color: INK2, fontSize: 12 },
        markLine: {
          symbol: "none", silent: true, data: [{ yAxis: m.target }],
          lineStyle: { color: CLASS_COLORS[0], type: "dashed", width: 1 },
          label: { formatter: `Mục tiêu ${fmtNum(m.target)}`, position: "insideEndTop", color: INK2, fontSize: 11 },
        },
      },
      ...m.baselines.map((b, i) => ({
        name: b.model, type: "bar", barWidth: "20%", data: b.ba,
        itemStyle: { color: ["#9aa8a8", "#ccd3cf"][i], borderRadius: [4, 4, 0, 0] },
      })),
    ],
  };
}
