import {
  AXIS, decimalAxisLabel, BRAND, endLabel, GRID, INK2, INK3, LINE_POINTER, formatValue, SPLIT, TOOLTIP, VALUE_AXIS, WHITE, ZERO_LINE,
} from "@/components/charts/theme";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_COLORS } from "@/lib/domain/scales";
import { formatMonth, formatNumber } from "@/lib/utils/format";
import type { UnitForecast } from "../types";

const DRY = FORECAST_CLASS_COLORS[ForecastClass.Drought];

/**
 * SPEI-3 history joined to the 1–3 month forecast median and its 10–90 % quantile band.
 * Shaded areas mark the drought zone (SPEI ≤ −1) and the wet zone (SPEI ≥ 1); a dashed vertical line marks
 * the issue month; the last forecast median is labelled on the line itself.
 */
export function speiOption({ months, spei3, forecast }: {
  months: string[];
  spei3: (number | null)[];
  forecast: UnitForecast;
}): object {
  const horizons = forecast.horizons;
  const x = [...months, ...horizons.map((h) => h.target)];
  const n = months.length;
  const pad = (arr: (number | null)[], at: number) => x.map((_, i) => (i >= at && i - at < arr.length ? arr[i - at] : null));
  const last = spei3[n - 1] ?? 0;
  const forecastLine = pad([last, ...horizons.map((h) => h.q50)], n - 1);
  const lower = pad([last, ...horizons.map((h) => h.q10)], n - 1);
  const width = pad([0, ...horizons.map((h) => h.q90 - h.q10)], n - 1);
  const observed = pad(horizons.map((h) => h.observed), n);
  const hasObserved = horizons.some((h) => h.observed !== null);
  const lastQ50 = horizons[horizons.length - 1].q50;

  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: LINE_POINTER, valueFormatter: formatValue },
    legend: { show: false },
    grid: { ...GRID, top: 24, right: 46 },
    xAxis: { type: "category", data: x.map(formatMonth), boundaryGap: false, ...AXIS },
    yAxis: { type: "value", min: -3, max: 3, interval: 1, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(0) },
    dataZoom: [{ type: "inside", startValue: Math.max(0, n - 24) }],
    series: [
      {
        name: "Lịch sử", type: "line", data: [...spei3, null, null, null], showSymbol: false,
        lineStyle: { width: 1.75, color: INK2 }, itemStyle: { color: INK2 },
        markArea: {
          silent: true,
          data: [
            [{ yAxis: -3, itemStyle: { color: "rgba(247,165,65,0.12)" }, label: { show: true, position: "insideBottomLeft", formatter: "Vùng hạn  ≤ −1", color: "#a4561a", fontSize: 11, fontWeight: "normal" } }, { yAxis: -1 }],
            [{ yAxis: 1, itemStyle: { color: "rgba(58,134,200,0.07)" }, label: { show: true, position: "insideTopLeft", formatter: "Vùng ẩm  ≥ 1", color: "#2d6a9f", fontSize: 11, fontWeight: "normal" } }, { yAxis: 3 }],
          ],
        },
        markLine: {
          symbol: "none", silent: true,
          data: [
            { yAxis: 0, lineStyle: { color: ZERO_LINE, type: "solid", width: 1 }, label: { show: false } },
            {
              xAxis: formatMonth(months[n - 1]),
              lineStyle: { color: INK3, type: [3, 3], width: 1 },
              label: { formatter: "Phát hành", position: "end", color: INK3, fontSize: 11, distance: 4 },
            },
          ],
        },
      },
      // The band is an invisible lower bound plus a stacked width; stackStrategy "all" also stacks negative lower bounds.
      { name: "band-lo", type: "line", data: lower, stack: "band", stackStrategy: "all", symbol: "none", lineStyle: { opacity: 0 }, tooltip: { show: false } },
      {
        name: "Khoảng 10–90%", type: "line", data: width, stack: "band", stackStrategy: "all", symbol: "none",
        lineStyle: { opacity: 0 }, areaStyle: { color: "rgba(217,72,28,0.18)" }, itemStyle: { color: "rgba(217,72,28,0.4)" }, tooltip: { show: false },
      },
      {
        name: "Dự báo", type: "line", data: forecastLine, symbolSize: 7, symbol: "circle",
        lineStyle: { type: [5, 3], width: 2, color: DRY }, itemStyle: { color: DRY, borderColor: WHITE, borderWidth: 1.5 },
        endLabel: endLabel(formatNumber(lastQ50), DRY),
      },
      ...(hasObserved ? [{
        name: "SPEI-3 thật", type: "scatter", data: observed, symbol: "diamond", symbolSize: 10,
        itemStyle: { color: BRAND, borderColor: WHITE, borderWidth: 1.5 },
      }] : []),
    ],
  };
}
