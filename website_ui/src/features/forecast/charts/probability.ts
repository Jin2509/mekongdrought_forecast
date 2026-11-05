import { AXIS, GRID, INK, LEGEND, SHADOW_POINTER, SPLIT, TOOLTIP } from "@/components/charts/theme";
import { CLASS_COLORS, CLASS_NAMES } from "@/lib/domain/scales";
import { fmtMonth } from "@/lib/utils/format";
import type { UnitForecast } from "../types";

/** Xác suất ba lớp hạn theo từng tháng dự báo. */
export function probabilityOption(fc: UnitForecast) {
  const keys = ["drought", "normal", "wet"] as const;
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: (v: unknown) => `${Math.round(Number(v))}%` },
    legend: { ...LEGEND },
    grid: GRID,
    xAxis: { type: "category", data: fc.horizons.map((h) => fmtMonth(h.target)), ...AXIS },
    yAxis: { type: "value", max: 100, ...AXIS, ...SPLIT, axisLine: { show: false }, axisLabel: { ...AXIS.axisLabel, formatter: "{value}%" } },
    series: keys.map((k, i) => ({
      name: CLASS_NAMES[i], type: "bar", stack: "p", barWidth: "42%",
      itemStyle: { color: CLASS_COLORS[i], borderColor: "#fff", borderWidth: 1 },
      label: { show: true, formatter: (p: { value: number }) => (p.value >= 10 ? `${Math.round(p.value)}%` : ""), color: i === 1 ? INK : "#fff", fontSize: 12 },
      data: fc.horizons.map((h) => h.probs[k] * 100),
    })),
  };
}
