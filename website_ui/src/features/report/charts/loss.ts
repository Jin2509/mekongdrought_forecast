import { AXIS, BRAND, INK2, INK4, LEGEND, LINE_POINTER, SHADOW_POINTER, SPLIT, TOOLTIP, VALUE_AXIS, WHITE, decimalAxisLabel, formatValue } from "@/components/charts/theme";
import { formatNumber } from "@/lib/utils/format";
import { CLIMATOLOGY_COLOR, HORIZON_COLORS, OOF_COLOR } from "../constants";
import type { HorizonReport } from "../types";

/**
 * Training loss of the neural-network part per epoch (scikit-learn `MLPClassifier.loss_curve_`): mean cross-entropy
 * on the training rows plus the L2 penalty (alpha = 10), optimised with Adam. One line per lead time that uses the
 * network (w > 0); a flattening line means the optimiser converged.
 */
export function lossCurveOption(horizons: HorizonReport[]): object {
  const shown = horizons.filter((h) => h.training.lossCurve.length > 0);
  const epochs = Math.max(0, ...shown.map((h) => h.training.lossCurve.length));
  return {
    tooltip: {
      ...TOOLTIP, trigger: "axis", axisPointer: LINE_POINTER, valueFormatter: formatValue,
      formatter: (params: { axisValue: string; seriesName: string; value: number | null; color: string }[]) =>
        [`Epoch ${params[0]?.axisValue ?? ""}`, ...params.filter((p) => p.value !== null && p.value !== undefined)
          .map((p) => `${p.seriesName}: ${formatNumber(p.value, 3)}`)].join("<br/>"),
    },
    legend: { ...LEGEND },
    grid: { left: 40, right: 16, top: 36, bottom: 40 },
    xAxis: {
      type: "category", data: Array.from({ length: epochs }, (_, i) => String(i + 1)), boundaryGap: false, ...AXIS,
      name: "Epoch", nameLocation: "middle", nameGap: 26, nameTextStyle: { color: INK4, fontSize: 11 },
      axisLabel: { ...AXIS.axisLabel, interval: 24 },
    },
    yAxis: { type: "value", min: 0, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    series: shown.map((h) => ({
      name: `Trước ${h.h} tháng`, type: "line", showSymbol: false, data: h.training.lossCurve,
      lineStyle: { width: 2, color: HORIZON_COLORS[h.h] }, itemStyle: { color: HORIZON_COLORS[h.h] },
      endLabel: { show: true, color: INK2, fontSize: 11, formatter: (p: { value: number }) => formatNumber(p.value) },
    })),
  };
}

/**
 * Cross-entropy (log-loss, -mean log p of the true class) of the final calibrated probabilities on CV out-of-fold
 * and on the test split, against Climatology on the same test rows. The dashed line is ln 3, the loss of always
 * giving each class one third. Lower is better.
 */
export function logLossOption(horizons: HorizonReport[]): object {
  const bar = (name: string, color: string, data: number[]) => ({
    name, type: "bar", barWidth: "22%", barGap: "0%", data,
    itemStyle: { color, borderRadius: [4, 4, 0, 0], borderColor: WHITE, borderWidth: 2 },
    label: { show: true, position: "top", color: INK2, fontSize: 11, formatter: (p: { value: number }) => formatNumber(p.value) },
  });
  const uniform = horizons[0]?.training.logLoss.uniform ?? Math.log(3);
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: formatValue },
    legend: { ...LEGEND },
    grid: { left: 36, right: 14, top: 40, bottom: 26 },
    xAxis: { type: "category", data: horizons.map((h) => `Trước ${h.h} tháng`), ...AXIS },
    yAxis: { type: "value", min: 0, max: 1.2, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    series: [
      {
        ...bar("Mô hình · CV", OOF_COLOR, horizons.map((h) => h.training.logLoss.oof)),
        markLine: {
          symbol: "none", silent: true, data: [{ yAxis: uniform }], lineStyle: { color: INK4, type: "dashed", width: 1 },
          label: { formatter: `Đoán đều 3 lớp ${formatNumber(uniform)}`, position: "insideEndTop", color: INK2, fontSize: 11 },
        },
      },
      bar("Mô hình · Test", BRAND, horizons.map((h) => h.training.logLoss.test)),
      bar("Climatology · Test", CLIMATOLOGY_COLOR, horizons.map((h) => h.training.logLoss.climatology)),
    ],
  };
}
