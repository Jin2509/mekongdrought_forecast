import { AXIS, BRAND, INK2, SHADOW_POINTER, SPLIT, TOOLTIP, VALUE_AXIS, WHITE } from "@/components/charts/theme";
import type { SriYear } from "@/lib/api/types";
import { formatPercent } from "@/lib/utils/format";
import { SRI_EVENT_COLOR } from "../constants";

/**
 * Share of coastal province-months (Ben Tre, Tra Vinh, Soc Trang, Bac Lieu, Ca Mau; February to April) at the high
 * SRI level, one bar per year of out-of-fold h1 forecasts. The level is high when SRI exceeds p85 of dry-season
 * out-of-fold SRI. Historical salinity years are highlighted, so a useful index shows tall highlighted bars and
 * short grey ones.
 */
export function sriYearsOption(years: SriYear[]): object {
  return {
    tooltip: {
      ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER,
      valueFormatter: (v: number | null) => (v === null ? "—" : formatPercent(v)),
    },
    grid: { left: 40, right: 12, top: 24, bottom: 26 },
    xAxis: { type: "category", data: years.map((y) => String(y.year)), ...AXIS },
    yAxis: {
      type: "value", min: 0, max: 1, ...VALUE_AXIS, ...SPLIT,
      axisLabel: { formatter: (v: number) => formatPercent(v) },
    },
    series: [{
      name: "Tỉ lệ ô mức Cao",
      type: "bar",
      barWidth: "55%",
      data: years.map((y) => ({
        value: y.highShare,
        itemStyle: { color: y.isEvent ? SRI_EVENT_COLOR : BRAND, borderRadius: [4, 4, 0, 0], borderColor: WHITE, borderWidth: 1 },
      })),
      label: {
        show: true, position: "top", color: INK2, fontSize: 10,
        formatter: (p: { value: number | null }) => (p.value ? formatPercent(p.value) : ""),
      },
    }],
  };
}
