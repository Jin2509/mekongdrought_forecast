import { AXIS, axisDecimal, INK2, num2, SHADOW_POINTER, SPLIT, TOOLTIP } from "@/components/charts/theme";
import type { SriParts } from "@/lib/api/types";
import type { UnitSalinity } from "@/lib/domain/aggregate";
import { CLASS_COLORS } from "@/lib/domain/scales";
import { fmtNum } from "@/lib/utils/format";

/** Các thành phần của chỉ số mặn. */
export function sriPartsOption(s: UnitSalinity, labels: Record<keyof SriParts, string>) {
  const keys = Object.keys(s.parts) as (keyof SriParts)[];
  const lim = Math.max(0.1, ...keys.map((k) => Math.abs(s.parts[k]))) * 1.5;
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: num2 },
    grid: { left: 4, right: 8, top: 8, bottom: 22, containLabel: true },
    xAxis: { type: "value", min: -lim, max: lim, splitNumber: 2, ...AXIS, ...SPLIT, axisLabel: axisDecimal(1) },
    yAxis: { type: "category", data: keys.map((k) => labels[k]), inverse: true, ...AXIS, axisLabel: { color: INK2, fontSize: 11.5 } },
    series: [{
      type: "bar", barWidth: "55%",
      data: keys.map((k) => ({
        value: s.parts[k],
        itemStyle: { color: s.parts[k] >= 0 ? CLASS_COLORS[0] : CLASS_COLORS[2], borderRadius: s.parts[k] < 0 ? [3, 0, 0, 3] : [0, 3, 3, 0] },
        label: { position: s.parts[k] < 0 ? "left" : "right" },
      })),
      label: { show: true, formatter: (p: { value: number }) => fmtNum(p.value), fontSize: 11, color: INK2 },
    }],
  };
}
