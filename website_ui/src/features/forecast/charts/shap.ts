import { AXIS, decimalAxisLabel, INK2, INK3, formatValue, SHADOW_POINTER, SPLIT, TOOLTIP } from "@/components/charts/theme";
import type { Explanation } from "@/lib/api/types";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_COLORS } from "@/lib/domain/scales";
import { formatNumber } from "@/lib/utils/format";

const MAX_FEATURES = 10;

/**
 * SHAP contributions of the strongest features, as diverging horizontal bars.
 * Values are in SPEI-3 units: base + Σ SHAP = predicted median. Negative contributions push the
 * forecast towards drought and use the drought colour; positive ones use the wet colour.
 */
export function shapOption(explanation: Pick<Explanation, "base" | "prediction" | "values">): object {
  const values = [...explanation.values].slice(0, MAX_FEATURES).reverse();
  const limit = Math.max(0.05, ...values.map((v) => Math.abs(v.shap))) * 1.45;
  return {
    tooltip: {
      ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER,
      formatter: (points: { dataIndex: number }[]) => {
        const v = values[points[0].dataIndex];
        return `${v.label}<br/>Giá trị: ${formatValue(v.raw)}<br/>SHAP: <b>${formatValue(v.shap)}</b>`;
      },
    },
    grid: { left: 4, right: 8, top: 28, bottom: 22, containLabel: true },
    title: {
      text: `Gốc ${formatNumber(explanation.base)}, dự báo ${formatNumber(explanation.prediction)}`, right: 0, top: 0,
      textStyle: { fontSize: 11.5, fontWeight: "normal", color: INK3 },
    },
    xAxis: { type: "value", min: -limit, max: limit, splitNumber: 4, ...AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    yAxis: { type: "category", data: values.map((v) => v.label), ...AXIS, axisLabel: { color: INK2, fontSize: 11.5 } },
    series: [{
      type: "bar", barWidth: "58%",
      data: values.map((v) => {
        const isDrying = v.shap < 0;
        return {
          value: v.shap,
          itemStyle: {
            color: FORECAST_CLASS_COLORS[isDrying ? ForecastClass.Drought : ForecastClass.Wet],
            borderRadius: isDrying ? [2, 0, 0, 2] : [0, 2, 2, 0],
          },
          label: { position: isDrying ? "left" : "right" },
        };
      }),
      label: { show: true, formatter: (p: { value: number }) => formatNumber(p.value), fontSize: 11, color: INK2 },
    }],
  };
}
