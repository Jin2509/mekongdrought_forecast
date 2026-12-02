import {
  AXIS, BRAND, INK, INK2, INK4, LEGEND, LINE_POINTER, SHADOW_POINTER, SPLIT, TOOLTIP, VALUE_AXIS, WHITE, decimalAxisLabel,
  formatValue,
} from "@/components/charts/theme";
import type { SpeiStationScores } from "@/lib/api/types";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_COLORS } from "@/lib/domain/scales";
import { formatMonth, formatNumber } from "@/lib/utils/format";
import { HORIZON_COLORS, PERSISTENCE_COLOR } from "../constants";
import type { Horizon, HorizonReport, SpeiPoint } from "../types";

/** The SPEI-3 value at or below which a month is classed as drought. */
const DROUGHT_SPEI = -1;

export type SpeiMeasure = "r" | "rmse";

/**
 * SPEI-3 value skill per lead time on the test split, forecast median against Persistence (SPEI-3 at the issue
 * month kept unchanged): Pearson correlation with the observed SPEI-3 (higher is better) or RMSE in SPEI units
 * (lower is better). One measure per chart, never two scales on one axis.
 */
export function speiSkillOption(horizons: HorizonReport[], measure: SpeiMeasure): object {
  const pick = (h: HorizonReport, model: boolean) => (measure === "r"
    ? (model ? h.spei.r : h.spei.persistenceR)
    : (model ? h.spei.rmse : h.spei.persistenceRmse));
  const bar = (name: string, color: string, model: boolean) => ({
    name, type: "bar", barWidth: "26%", barGap: "0%", data: horizons.map((h) => pick(h, model)),
    itemStyle: { color, borderRadius: [4, 4, 0, 0], borderColor: WHITE, borderWidth: 2 },
    label: { show: true, position: "top", color: INK2, fontSize: 11, formatter: (p: { value: number }) => formatNumber(p.value) },
  });
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: formatValue },
    legend: { ...LEGEND },
    grid: { left: 36, right: 12, top: 40, bottom: 26 },
    xAxis: { type: "category", data: horizons.map((h) => `Trước ${h.h} tháng`), ...AXIS },
    yAxis: { type: "value", min: 0, ...(measure === "r" ? { max: 1 } : {}), ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    series: [bar("Mô hình", BRAND, true), bar("Persistence", PERSISTENCE_COLOR, false)],
  };
}

/**
 * Observed SPEI-3 against the forecast median for one station and lead time, by target month, over the test split
 * and the forward months after it (shaded), with the 80% forecast interval (q10–q90) as a band and the drought
 * boundary (SPEI-3 = -1) dashed. Where the black line leaves the band, the forecast missed.
 */
export function speiTimelineOption(points: SpeiPoint[], h: Horizon): object {
  const rows = [...points].sort((a, b) => a.target.localeCompare(b.target));
  const firstForward = rows.find((p) => p.split === "forward");
  const color = HORIZON_COLORS[h];
  const width = (p: SpeiPoint) => (p.q10 === null || p.q90 === null ? null : p.q90 - p.q10);
  return {
    tooltip: {
      ...TOOLTIP, trigger: "axis", axisPointer: LINE_POINTER,
      formatter: (params: { dataIndex: number }[]) => {
        const p = rows[params[0]?.dataIndex ?? 0];
        if (!p) return "";
        return [
          `<b>${formatMonth(p.target)}</b>`,
          `SPEI-3 thật: ${formatNumber(p.observed)}`,
          `Dự báo: ${formatNumber(p.q50)} (80%: ${formatNumber(p.q10)} đến ${formatNumber(p.q90)})`,
        ].join("<br/>");
      },
    },
    legend: { ...LEGEND, data: ["SPEI-3 thật", "Dự báo", "Khoảng 80%"] },
    grid: { left: 36, right: 16, top: 36, bottom: 28 },
    xAxis: {
      type: "category", data: rows.map((p) => formatMonth(p.target)), boundaryGap: false, ...AXIS,
      axisLabel: { ...AXIS.axisLabel, interval: 5 },
    },
    yAxis: { type: "value", min: -3, max: 3, interval: 1, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(0) },
    series: [
      {
        name: "band-base", type: "line", stack: "band", silent: true, symbol: "none", tooltip: { show: false },
        data: rows.map((p) => p.q10), lineStyle: { opacity: 0 }, legendHoverLink: false,
      },
      {
        name: "Khoảng 80%", type: "line", stack: "band", silent: true, symbol: "none", tooltip: { show: false },
        data: rows.map(width), lineStyle: { opacity: 0 }, areaStyle: { color, opacity: 0.16 }, itemStyle: { color },
      },
      {
        name: "Dự báo", type: "line", symbol: "circle", symbolSize: 5, showSymbol: false, data: rows.map((p) => p.q50),
        lineStyle: { width: 2, color }, itemStyle: { color },
      },
      {
        name: "SPEI-3 thật", type: "line", symbol: "circle", symbolSize: 5, showSymbol: false, data: rows.map((p) => p.observed),
        lineStyle: { width: 2, color: INK }, itemStyle: { color: INK },
        markLine: {
          symbol: "none", silent: true, data: [{ yAxis: DROUGHT_SPEI }],
          lineStyle: { color: FORECAST_CLASS_COLORS[ForecastClass.Drought], type: "dashed", width: 1 },
          label: { formatter: "Ngưỡng hạn −1", position: "insideStartBottom", color: INK2, fontSize: 11 },
        },
        ...(firstForward ? {
          markArea: {
            silent: true, itemStyle: { color: "rgba(224,102,42,0.06)" },
            label: { show: true, position: "insideTop", color: INK2, fontSize: 11, formatter: "Sau tập test" },
            data: [[{ xAxis: formatMonth(firstForward.target) }, { xAxis: formatMonth(rows[rows.length - 1].target) }]],
          },
        } : {}),
      },
    ],
  };
}

/**
 * RMSE of SPEI-3 (SPEI units, lower is better) per station for one lead time, forecast median against Persistence,
 * stations ordered from most to least accurate forecast.
 */
export function speiStationsOption(stations: SpeiStationScores[], names: Readonly<Record<string, string>>): object {
  const rows = [...stations].sort((a, b) => (a.rmse ?? Infinity) - (b.rmse ?? Infinity));
  const bar = (name: string, color: string, data: (number | null)[]) => ({
    name, type: "bar", barWidth: 9, barGap: "20%", data,
    itemStyle: { color, borderRadius: [0, 4, 4, 0] },
  });
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: formatValue },
    legend: { ...LEGEND },
    grid: { left: 8, right: 20, top: 32, bottom: 22, containLabel: true },
    xAxis: { type: "value", min: 0, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    yAxis: {
      type: "category", data: rows.map((s) => names[s.station] ?? s.station), inverse: true, ...AXIS, axisLine: { show: false },
      axisLabel: { ...AXIS.axisLabel, color: INK2 },
    },
    series: [
      bar("Mô hình", BRAND, rows.map((s) => s.rmse)),
      bar("Persistence", PERSISTENCE_COLOR, rows.map((s) => s.persistenceRmse)),
    ],
    textStyle: { color: INK4 },
  };
}
