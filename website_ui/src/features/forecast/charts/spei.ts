import { AXIS, axisDecimal, BRAND, GRID, INK2, INK3, LEGEND, num2, SPLIT, TOOLTIP } from "@/components/charts/theme";
import { CLASS_COLORS } from "@/lib/domain/scales";
import { fmtMonth } from "@/lib/utils/format";
import type { UnitForecast } from "../types";

/** SPEI-3 lịch sử nối với dự báo và dải q0,1–q0,9. */
export function speiOption({ months, spei3, fc }: { months: string[]; spei3: (number | null)[]; fc: UnitForecast }) {
  const hz = fc.horizons;
  const x = [...months, ...hz.map((h) => h.target)];
  const n = months.length;
  const pad = (arr: (number | null)[], at: number) => x.map((_, i) => (i >= at && i - at < arr.length ? arr[i - at] : null));
  const last = spei3[n - 1] ?? 0;
  const fcLine = pad([last, ...hz.map((h) => h.q50)], n - 1);
  const lower = pad([last, ...hz.map((h) => h.q10)], n - 1);
  const width = pad([0, ...hz.map((h) => h.q90 - h.q10)], n - 1);
  const observed = pad(hz.map((h) => h.observed), n);
  const hasObs = hz.some((h) => h.observed !== null);

  return {
    tooltip: { ...TOOLTIP, trigger: "axis", valueFormatter: num2 },
    legend: { ...LEGEND, data: ["Lịch sử", "Dự báo", "Khoảng 10–90%", ...(hasObs ? ["Đo thực"] : [])] },
    grid: GRID,
    xAxis: { type: "category", data: x.map(fmtMonth), boundaryGap: false, ...AXIS },
    yAxis: { type: "value", min: -3, max: 3, ...AXIS, ...SPLIT, axisLine: { show: false }, axisLabel: axisDecimal(0) },
    dataZoom: [{ type: "inside", startValue: Math.max(0, n - 24) }],
    series: [
      {
        name: "Lịch sử", type: "line", data: [...spei3, null, null, null], showSymbol: false,
        lineStyle: { width: 2, color: INK2 }, itemStyle: { color: INK2 },
        markLine: {
          symbol: "none", silent: true,
          label: { formatter: "{b}", position: "insideStartTop", color: INK3, fontSize: 11 },
          data: [
            { yAxis: -1, name: "Hạn", lineStyle: { color: CLASS_COLORS[0], type: "dashed", width: 1 } },
            { yAxis: 1, name: "Ẩm", lineStyle: { color: CLASS_COLORS[2], type: "dashed", width: 1 } },
          ],
        },
      },
      // Dải = cận dưới (ẩn) + độ rộng xếp chồng; stackStrategy "all" để cộng cả khi cận dưới âm.
      { name: "band-lo", type: "line", data: lower, stack: "band", stackStrategy: "all", symbol: "none", lineStyle: { opacity: 0 }, tooltip: { show: false } },
      {
        name: "Khoảng 10–90%", type: "line", data: width, stack: "band", stackStrategy: "all", symbol: "none",
        lineStyle: { opacity: 0 }, areaStyle: { color: "rgba(200,69,27,0.16)" }, itemStyle: { color: "rgba(200,69,27,0.4)" }, tooltip: { show: false },
      },
      {
        name: "Dự báo", type: "line", data: fcLine, symbolSize: 8,
        lineStyle: { type: "dashed", width: 2, color: CLASS_COLORS[0] }, itemStyle: { color: CLASS_COLORS[0], borderColor: "#fff", borderWidth: 2 },
      },
      ...(hasObs ? [{ name: "Đo thực", type: "scatter", data: observed, symbol: "diamond", symbolSize: 11, itemStyle: { color: BRAND, borderColor: "#fff", borderWidth: 2 } }] : []),
    ],
  };
}
