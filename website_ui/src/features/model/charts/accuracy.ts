import { AXIS, decimalAxisLabel, BRAND, GRID, INK2, LEGEND, formatValue, SHADOW_POINTER, SPLIT, TOOLTIP, VALUE_AXIS } from "@/components/charts/theme";
import type { Metrics } from "@/lib/api/types";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_COLORS } from "@/lib/domain/scales";
import { formatNumber } from "@/lib/utils/format";

/**
 * Balanced accuracy (mean per-class recall, 0–1) per lead time for the chosen model and each baseline,
 * with the acceptance target drawn as a dashed line.
 */
export function accuracyOption(m: Metrics): object {
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: formatValue },
    legend: { ...LEGEND },
    grid: GRID,
    xAxis: { type: "category", data: m.horizons.map((h) => `Trước ${h.h} tháng`), ...AXIS },
    yAxis: { type: "value", min: 0, max: 1, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    series: [
      {
        name: "Mô hình chọn", type: "bar", barWidth: "20%", barGap: "12%", itemStyle: { color: BRAND, borderRadius: [3, 3, 0, 0] },
        data: m.horizons.map((h) => h.balanced_accuracy),
        label: { show: true, position: "top", formatter: (p: { value: number }) => formatNumber(p.value), color: INK2, fontSize: 12 },
        markLine: {
          symbol: "none", silent: true, data: [{ yAxis: m.target }],
          lineStyle: { color: FORECAST_CLASS_COLORS[ForecastClass.Drought], type: "dashed", width: 1 },
          label: { formatter: `Mục tiêu ${formatNumber(m.target)}`, position: "insideEndTop", color: INK2, fontSize: 11 },
        },
      },
      ...m.baselines.map((b, i) => ({
        name: b.model, type: "bar", barWidth: "20%", data: b.ba,
        itemStyle: { color: ["#a3adb8", "#d3d9df"][i], borderRadius: [3, 3, 0, 0] },
      })),
    ],
  };
}
