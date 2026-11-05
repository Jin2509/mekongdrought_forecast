import { AXIS, axisDecimal, INK2, num2, SHADOW_POINTER, SPLIT, TOOLTIP } from "@/components/charts/theme";
import type { Explanation } from "@/lib/api/types";
import { CLASS_COLORS } from "@/lib/domain/scales";
import { fmtNum } from "@/lib/utils/format";

/** SHAP: đóng góp của từng yếu tố vào dự báo. */
export function shapOption(ex: Pick<Explanation, "base" | "prediction" | "values">) {
  const vals = [...ex.values].slice(0, 10).reverse();
  const lim = Math.max(0.05, ...vals.map((v) => Math.abs(v.shap))) * 1.45;
  return {
    tooltip: {
      ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER,
      formatter: (ps: { dataIndex: number }[]) => {
        const v = vals[ps[0].dataIndex];
        return `${v.label}<br/>Giá trị: ${num2(v.raw)}<br/>SHAP: <b>${num2(v.shap)}</b>`;
      },
    },
    grid: { left: 4, right: 8, top: 28, bottom: 22, containLabel: true },
    title: { text: `Gốc ${fmtNum(ex.base)}, dự báo ${fmtNum(ex.prediction)}`, right: 0, top: 0, textStyle: { fontSize: 12, fontWeight: 500, color: INK2 } },
    xAxis: { type: "value", min: -lim, max: lim, splitNumber: 4, ...AXIS, ...SPLIT, axisLabel: axisDecimal(1) },
    yAxis: { type: "category", data: vals.map((v) => v.label), ...AXIS, axisLabel: { color: INK2, fontSize: 11.5 } },
    series: [{
      type: "bar", barWidth: "58%",
      data: vals.map((v) => ({
        value: v.shap,
        itemStyle: { color: v.shap < 0 ? CLASS_COLORS[0] : CLASS_COLORS[2], borderRadius: v.shap < 0 ? [3, 0, 0, 3] : [0, 3, 3, 0] },
        label: { position: v.shap < 0 ? "left" : "right" },
      })),
      label: { show: true, formatter: (p: { value: number }) => fmtNum(p.value), fontSize: 11, color: INK2 },
    }],
  };
}
