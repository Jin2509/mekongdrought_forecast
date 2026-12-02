import { AXIS, BRAND, INK2, LEGEND, SHADOW_POINTER, SPLIT, TOOLTIP, VALUE_AXIS, WHITE, decimalAxisLabel, formatValue } from "@/components/charts/theme";
import type { ForwardHorizon } from "@/lib/api/types";
import { formatNumber } from "@/lib/utils/format";
import { FORWARD_COLOR, PERSISTENCE_COLOR } from "../constants";
import type { HorizonReport } from "../types";

export type ForwardMeasure = "r" | "rmse";

/**
 * SPEI-3 value skill per lead time: the frozen model on the test split, the same model on the forward months after
 * it, and Persistence on the forward months. Correlation with observed SPEI-3 (higher is better) or RMSE in SPEI
 * units (lower is better); one measure per chart.
 */
export function forwardSkillOption(test: HorizonReport[], forward: ForwardHorizon[], measure: ForwardMeasure): object {
  const pick = (f: ForwardHorizon | undefined, persistence: boolean) =>
    (f ? (measure === "r" ? (persistence ? f.persistenceR : f.r) : (persistence ? f.persistenceRmse : f.rmse)) : null);
  const bar = (name: string, color: string, data: (number | null)[]) => ({
    name, type: "bar", barWidth: "20%", barGap: "0%", data,
    itemStyle: { color, borderRadius: [4, 4, 0, 0], borderColor: WHITE, borderWidth: 2 },
    label: { show: true, position: "top", color: INK2, fontSize: 10, formatter: (p: { value: number }) => formatNumber(p.value) },
  });
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: formatValue },
    legend: { ...LEGEND },
    grid: { left: 36, right: 12, top: 40, bottom: 26 },
    xAxis: { type: "category", data: test.map((h) => `Trước ${h.h} tháng`), ...AXIS },
    yAxis: { type: "value", ...(measure === "r" ? { min: -0.2, max: 1 } : { min: 0 }), ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    series: [
      bar("Tập test", BRAND, test.map((h) => (measure === "r" ? h.spei.r : h.spei.rmse))),
      bar("Sau tập test", FORWARD_COLOR, test.map((h) => pick(forward.find((f) => f.h === h.h), false))),
      bar("Persistence sau test", PERSISTENCE_COLOR, test.map((h) => pick(forward.find((f) => f.h === h.h), true))),
    ],
  };
}
