import { AXIS, INK, INK2, SHADOW_POINTER, TOOLTIP, WHITE } from "@/components/charts/theme";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_COLORS, FORECAST_CLASSES } from "@/lib/domain/scales";
import { formatMonth } from "@/lib/utils/format";
import { FORECAST_CLASS_LABELS } from "@/locales/vi";
import type { UnitForecast } from "../types";

/** Segments narrower than this share (in percent) get no inline label. */
const MIN_LABELLED_PERCENT = 9;

/**
 * Class probabilities per forecast month as 100 % stacked horizontal bars.
 * Input probabilities are fractions (0–1) and are shown as percentages.
 */
export function probabilityOption(forecast: UnitForecast): object {
  return {
    tooltip: { ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER, valueFormatter: (v: unknown) => `${Math.round(Number(v))}%` },
    legend: { show: false },
    grid: { left: 4, right: 4, top: 4, bottom: 4, containLabel: true },
    xAxis: { type: "value", max: 100, show: false },
    yAxis: {
      type: "category", inverse: true, data: forecast.horizons.map((h) => formatMonth(h.target)), ...AXIS,
      axisLine: { show: false }, axisLabel: { color: INK2, fontSize: 12, fontWeight: "bold" },
    },
    series: FORECAST_CLASSES.map((forecastClass) => {
      const isNormal = forecastClass === ForecastClass.Normal;
      return {
        name: FORECAST_CLASS_LABELS[forecastClass], type: "bar", stack: "probability", barWidth: 22,
        itemStyle: { color: FORECAST_CLASS_COLORS[forecastClass], borderColor: WHITE, borderWidth: 1.5 },
        label: {
          show: true, position: "inside", fontSize: 11.5, fontWeight: "bold", color: isNormal ? INK : WHITE,
          formatter: (p: { value: number }) => (p.value >= MIN_LABELLED_PERCENT
            ? `${isNormal ? "" : `${FORECAST_CLASS_LABELS[forecastClass]} `}${Math.round(p.value)}%`
            : ""),
        },
        data: forecast.horizons.map((h) => h.probs[forecastClass] * 100),
      };
    }),
  };
}
