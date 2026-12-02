/**
 * Shared ECharts styling, following newsroom and statistics-office chart guides (FT, ONS): light horizontal
 * gridlines behind the data, no tick marks, small grey axis text, direct labels instead of legends where
 * possible, and colour used only to tell series apart. Canvas charts cannot read CSS variables, so the
 * values below mirror `styles/tokens.css`.
 */
import { formatNumber } from "@/lib/utils/format";

export const INK = "#0f1b24";
export const INK2 = "#3d4b57";
export const INK3 = "#66737f";
export const INK4 = "#8d98a3";
export const AXISLINE = "#cdd3da";
export const BRAND = "#0b5d6b";
export const GRIDLINE = "#edf0f3";
export const WHITE = "#ffffff";
export const ZERO_LINE = "rgba(15,27,36,0.35)";

export const AXIS = {
  axisLine: { lineStyle: { color: AXISLINE } },
  axisTick: { show: false },
  axisLabel: { color: INK3, fontSize: 11, margin: 10 },
};
/** Value axis: no axis line, only horizontal gridlines. */
export const VALUE_AXIS = { ...AXIS, axisLine: { show: false } };
export const SPLIT = { splitLine: { lineStyle: { color: GRIDLINE, width: 1 } } };
export const GRID = { left: 36, right: 14, top: 34, bottom: 26, containLabel: false };
export const LEGEND = {
  top: 0, left: 0, itemWidth: 14, itemHeight: 8, itemGap: 14, icon: "roundRect",
  textStyle: { color: INK2, fontSize: 12 },
};
export const TOOLTIP = {
  backgroundColor: WHITE,
  borderWidth: 0,
  padding: [8, 10],
  textStyle: { color: INK, fontSize: 12.5 },
  extraCssText: "box-shadow:0 2px 6px rgba(15,27,36,.08),0 12px 32px rgba(15,27,36,.14);border-radius:8px;",
};
export const SHADOW_POINTER = { type: "shadow", shadowStyle: { color: "rgba(15,27,36,.04)" } };
export const LINE_POINTER = { type: "line", lineStyle: { color: INK4, width: 1, type: "dashed" } };
/** Label drawn at the end of a line series, used instead of a legend. */
export const endLabel = (text: string, color: string) => ({
  show: true, formatter: text, color, fontSize: 12, fontWeight: "bold", distance: 6,
});
/** Tooltip value formatter: two decimals, "—" for gaps in a series. */
export const formatValue = (value: unknown): string => (value === null || value === undefined ? "—" : formatNumber(Number(value)));

/** Axis label style that prints values with a fixed number of decimals. */
export const decimalAxisLabel = (decimals: number) => ({
  ...AXIS.axisLabel,
  formatter: (value: number) => formatNumber(value, decimals),
});
