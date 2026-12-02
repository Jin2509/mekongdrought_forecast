import { AXIS, LEGEND, SHADOW_POINTER, SPLIT, TOOLTIP, VALUE_AXIS, WHITE, decimalAxisLabel, formatValue } from "@/components/charts/theme";
import { HORIZON_COLORS } from "../constants";
import type { HorizonReport } from "../types";

interface Rate {
  label: string;
  value: (h: HorizonReport) => number;
}

/**
 * Ratio metrics on the test split, all on a 0–1 scale. Recall of class k = correct k / observed k (recall of drought
 * is POD). FAR = false drought warnings / all drought warnings (lower is better). CSI = hits / (hits + misses + false
 * alarms). Accuracy = correct / all rows; balanced accuracy = mean of the three recalls.
 */
const RATES: Rate[] = [
  { label: "Recall Hạn\n(POD)", value: (h) => h.test.recall[0] },
  { label: "Recall\nBình thường", value: (h) => h.test.recall[1] },
  { label: "Recall Ẩm", value: (h) => h.test.recall[2] },
  { label: "FAR\n(thấp là tốt)", value: (h) => h.test.far },
  { label: "CSI", value: (h) => h.test.csi },
  { label: "Accuracy", value: (h) => h.test.accuracy },
  { label: "Balanced\naccuracy", value: (h) => h.test.ba },
];

/** Grouped bars of the ratio metrics, one bar per lead time inside each metric. */
export function ratesOption(horizons: HorizonReport[]): object {
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: formatValue },
    legend: { ...LEGEND },
    grid: { left: 36, right: 12, top: 40, bottom: 44 },
    xAxis: {
      type: "category", data: RATES.map((r) => r.label), ...AXIS,
      axisLabel: { ...AXIS.axisLabel, interval: 0, lineHeight: 14, fontSize: 11 },
    },
    yAxis: { type: "value", min: 0, max: 1, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    series: horizons.map((h) => ({
      name: `Trước ${h.h} tháng`, type: "bar", barWidth: "22%", barGap: "0%",
      itemStyle: { color: HORIZON_COLORS[h.h], borderRadius: [4, 4, 0, 0], borderColor: WHITE, borderWidth: 2 },
      data: RATES.map((r) => r.value(h)),
    })),
  };
}
