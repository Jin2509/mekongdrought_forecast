import { AXIS, decimalAxisLabel, INK2, LEGEND, LINE_POINTER, SPLIT, TOOLTIP, VALUE_AXIS, WHITE, formatValue } from "@/components/charts/theme";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_COLORS } from "@/lib/domain/scales";
import { formatNumber } from "@/lib/utils/format";
import { FFNN_WEIGHT_COLORS, PERSISTENCE_COLOR } from "../constants";
import type { SearchConfig } from "../types";

const weightLabel = (w: number) => `w = ${formatNumber(w, 1)}`;
const cLabel = (c: number) => `C = ${formatNumber(c, 3)}`;

/**
 * Balanced accuracy against the L2 strength C of the logistic model (the grid of the model search), one solid line
 * per network weight w for the out-of-fold score and a dashed line for the training score. The chosen configuration
 * is ringed. Mirrors a "CV accuracy vs C" plot; the distance between dashed and solid lines is the train–CV gap.
 */
export function searchOption(configs: SearchConfig[]): object {
  const cs = [...new Set(configs.map((c) => c.c))].sort((a, b) => a - b);
  const ws = [...new Set(configs.map((c) => c.w))].sort((a, b) => a - b);
  const at = (w: number, c: number, key: "oofBa" | "trainBa") => configs.find((x) => x.w === w && x.c === c)?.[key] ?? null;
  const chosen = configs.find((c) => c.isSelected);
  const lines = ws.flatMap((w) => ([
    { key: "oofBa" as const, name: `CV ${weightLabel(w)}`, dashed: false },
    { key: "trainBa" as const, name: `Train ${weightLabel(w)}`, dashed: true },
  ]).map((s) => ({
    name: s.name, type: "line", symbol: "circle", symbolSize: 8, z: s.dashed ? 2 : 3,
    lineStyle: { width: 2, type: s.dashed ? "dashed" : "solid", color: FFNN_WEIGHT_COLORS[String(w)] },
    itemStyle: { color: FFNN_WEIGHT_COLORS[String(w)], borderColor: WHITE, borderWidth: 2 },
    data: cs.map((c) => at(w, c, s.key)),
  })));
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: LINE_POINTER, valueFormatter: formatValue },
    legend: { ...LEGEND },
    grid: { left: 40, right: 16, top: 56, bottom: 28 },
    xAxis: { type: "category", data: cs.map(cLabel), boundaryGap: false, ...AXIS },
    yAxis: { type: "value", scale: true, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(2) },
    series: [
      ...lines,
      ...(chosen ? [{
        name: "Cấu hình chọn", type: "scatter", symbol: "circle", symbolSize: 20, z: 4, tooltip: { show: false },
        itemStyle: { color: "transparent", borderColor: INK2, borderWidth: 2 },
        data: [[cs.indexOf(chosen.c), chosen.oofBa]],
      }] : []),
    ],
  };
}

/**
 * Train minus out-of-fold balanced accuracy for every configuration, with the pre-registered limit drawn as a
 * dashed line. Configurations over the limit are excluded from selection because they overfit.
 */
export function gapOption(configs: SearchConfig[], maxGap: number): object {
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: "rgba(15,27,36,.04)" } }, valueFormatter: formatValue },
    grid: { left: 40, right: 16, top: 24, bottom: 44 },
    xAxis: {
      type: "category", data: configs.map((c) => `${formatNumber(c.c, 3)}\n${weightLabel(c.w)}`), ...AXIS,
      axisLabel: { ...AXIS.axisLabel, fontSize: 10, lineHeight: 13 },
    },
    yAxis: { type: "value", min: 0, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(2) },
    series: [{
      name: "Train − CV", type: "bar", barWidth: "46%",
      data: configs.map((c) => ({
        value: c.gap,
        itemStyle: {
          color: c.gap > maxGap ? PERSISTENCE_COLOR : FFNN_WEIGHT_COLORS[String(c.w)],
          borderRadius: [4, 4, 0, 0], borderColor: c.isSelected ? INK2 : "transparent", borderWidth: c.isSelected ? 2 : 0,
        },
      })),
      label: { show: true, position: "top", color: INK2, fontSize: 10, formatter: (p: { value: number }) => formatNumber(p.value) },
      markLine: {
        symbol: "none", silent: true, data: [{ yAxis: maxGap }],
        lineStyle: { color: FORECAST_CLASS_COLORS[ForecastClass.Drought], type: "dashed", width: 1 },
        label: { formatter: `Giới hạn ${formatNumber(maxGap)}`, position: "insideEndTop", color: INK2, fontSize: 11 },
      },
    }],
  };
}
