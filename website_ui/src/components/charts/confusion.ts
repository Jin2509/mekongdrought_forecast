import { AXIS, INK, INK3, TOOLTIP } from "@/components/charts/theme";
import type { HorizonMetrics } from "@/lib/api/types";
import { formatNumber } from "@/lib/utils/format";

/**
 * Confusion matrix of one lead time as a heatmap. Cells show sample counts; colour encodes the share of
 * the row (true class), so a dark diagonal means most samples of each class were predicted correctly.
 */
export function confusionOption(hm: HorizonMetrics, classes: string[]): object {
  const data: number[][] = [];
  const rowSum = hm.confusion.map((r) => r.reduce((s, x) => s + x, 0));
  hm.confusion.forEach((row, i) => row.forEach((v, j) => data.push([j, i, v, v / rowSum[i]])));
  return {
    title: { text: `Trước ${hm.h} tháng · balanced acc. ${formatNumber(hm.balanced_accuracy)}`, left: "center", top: 0, textStyle: { fontSize: 13, fontWeight: "bold", color: INK } },
    tooltip: {
      ...TOOLTIP,
      formatter: (p: { value: number[] }) => `Thực tế: ${classes[p.value[1]]}<br/>Dự đoán: ${classes[p.value[0]]}<br/>${p.value[2]} mẫu (${Math.round(p.value[3] * 100)}% của hàng)`,
    },
    grid: { left: 88, right: 8, top: 30, bottom: 50 },
    xAxis: { type: "category", data: classes, name: "Dự đoán", nameLocation: "middle", nameGap: 30, nameTextStyle: { color: INK3 }, ...AXIS, axisLine: { show: false } },
    yAxis: { type: "category", data: classes, name: "Thực tế", nameLocation: "middle", nameGap: 72, nameTextStyle: { color: INK3 }, inverse: true, ...AXIS, axisLine: { show: false } },
    visualMap: { show: false, min: 0, max: 1, dimension: 3, inRange: { color: ["#f0f6f6", "#7fb6bd", "#0b5d6b"] } },
    series: [{
      type: "heatmap", data, itemStyle: { borderColor: "#fff", borderWidth: 2, borderRadius: 2 },
      label: { show: true, formatter: (p: { value: number[] }) => String(p.value[2]), color: INK, fontSize: 13, fontWeight: "bold", textBorderColor: "rgba(255,255,255,.8)", textBorderWidth: 2 },
    }],
  };
}
