import { AXIS, BRAND, INK, INK2, LEGEND, SHADOW_POINTER, SPLIT, TOOLTIP, VALUE_AXIS, WHITE, decimalAxisLabel } from "@/components/charts/theme";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_COLORS } from "@/lib/domain/scales";
import { formatNumber } from "@/lib/utils/format";
import { CLIMATOLOGY_COLOR, OOF_COLOR, PERSISTENCE_COLOR } from "../constants";
import type { HorizonReport } from "../types";

const BAR_SHARE = 0.18;

interface WhiskerApi {
  value: (dim: number) => number;
  coord: (point: [number, number]) => [number, number];
  size: (point: [number, number]) => [number, number];
}

/**
 * Whiskers of a 95% interval drawn over bar `slot` of `slots` in each category. Bar centres are recomputed from the
 * category band width, so the bars must use `barWidth = BAR_SHARE` of the band and `barGap: 0`.
 */
function whiskers(slot: number, slots: number, intervals: number[][]) {
  return {
    type: "custom", silent: true, z: 5, tooltip: { show: false },
    data: intervals.map(([low, high], i) => [i, low, high]),
    renderItem: (_: unknown, api: WhiskerApi) => {
      const band = api.size([1, 0])[0];
      const dx = (slot - (slots - 1) / 2) * BAR_SHARE * band;
      const [x, yLow] = api.coord([api.value(0), api.value(1)]);
      const [, yHigh] = api.coord([api.value(0), api.value(2)]);
      const cap = Math.max(4, BAR_SHARE * band * 0.22);
      const style = { stroke: INK, lineWidth: 1.5 };
      return {
        type: "group",
        children: [
          { type: "line", shape: { x1: x + dx, y1: yLow, x2: x + dx, y2: yHigh }, style },
          { type: "line", shape: { x1: x + dx - cap, y1: yLow, x2: x + dx + cap, y2: yLow }, style },
          { type: "line", shape: { x1: x + dx - cap, y1: yHigh, x2: x + dx + cap, y2: yHigh }, style },
        ],
      };
    },
  };
}

/**
 * Model comparison by lead time: balanced accuracy (mean per-class recall, 0–1) of the chosen model out-of-fold
 * (CV 2010–2021) and on the hold-out test, each with its 95% block-bootstrap interval, against Persistence and
 * Climatology on the test split. The pre-registered target is the dashed line.
 */
export function comparisonOption(horizons: HorizonReport[], target: number): object {
  const bar = (name: string, color: string, data: number[]) => ({
    name, type: "bar", barWidth: `${BAR_SHARE * 100}%`, barGap: "0%", data,
    itemStyle: { color, borderRadius: [4, 4, 0, 0], borderColor: WHITE, borderWidth: 2 },
  });
  return {
    tooltip: {
      ...TOOLTIP, trigger: "axis", axisPointer: SHADOW_POINTER,
      formatter: (params: { axisIndex: number; dataIndex: number }[]) => {
        const h = horizons[params[0]?.dataIndex ?? 0];
        return [
          `<b>Trước ${h.h} tháng</b>`,
          `CV: ${formatNumber(h.oof.ba)} (KTC 95% ${formatNumber(h.oof.ci95[0])}–${formatNumber(h.oof.ci95[1])})`,
          `Test: ${formatNumber(h.test.ba)} (KTC 95% ${formatNumber(h.test.ci95[0])}–${formatNumber(h.test.ci95[1])})`,
          `Persistence: ${formatNumber(h.test.persistenceBa)}`,
          `Climatology: ${formatNumber(h.test.climatologyBa)}`,
        ].join("<br/>");
      },
    },
    legend: { ...LEGEND, data: ["Mô hình · CV", "Mô hình · Test", "Persistence", "Climatology"] },
    grid: { left: 36, right: 14, top: 40, bottom: 26 },
    xAxis: { type: "category", data: horizons.map((h) => `Trước ${h.h} tháng`), ...AXIS },
    yAxis: { type: "value", min: 0, max: 1, ...VALUE_AXIS, ...SPLIT, axisLabel: decimalAxisLabel(1) },
    series: [
      {
        ...bar("Mô hình · CV", OOF_COLOR, horizons.map((h) => h.oof.ba)),
        markLine: {
          symbol: "none", silent: true, data: [{ yAxis: target }],
          lineStyle: { color: FORECAST_CLASS_COLORS[ForecastClass.Drought], type: "dashed", width: 1 },
          label: { formatter: `Mục tiêu ${formatNumber(target)}`, position: "insideEndTop", color: INK2, fontSize: 11 },
        },
      },
      {
        ...bar("Mô hình · Test", BRAND, horizons.map((h) => h.test.ba)),
        label: { show: true, position: "insideTop", color: WHITE, fontSize: 11, fontWeight: "bold", formatter: (p: { value: number }) => formatNumber(p.value) },
      },
      bar("Persistence", PERSISTENCE_COLOR, horizons.map((h) => h.test.persistenceBa)),
      bar("Climatology", CLIMATOLOGY_COLOR, horizons.map((h) => h.test.climatologyBa)),
      whiskers(0, 4, horizons.map((h) => h.oof.ci95)),
      whiskers(1, 4, horizons.map((h) => h.test.ci95)),
    ],
  };
}
