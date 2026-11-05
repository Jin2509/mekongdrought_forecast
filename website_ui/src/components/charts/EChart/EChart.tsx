"use client";

import { BarChart, HeatmapChart, LineChart, ScatterChart } from "echarts/charts";
import {
  DataZoomInsideComponent, GridComponent, LegendComponent, MarkLineComponent, TitleComponent,
  TooltipComponent, VisualMapComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";

echarts.use([
  BarChart, HeatmapChart, LineChart, ScatterChart, DataZoomInsideComponent, GridComponent, LegendComponent,
  MarkLineComponent, TitleComponent, TooltipComponent, VisualMapComponent, CanvasRenderer,
]);

export interface EChartProps {
  option: object;
  height?: number;
  label: string;
}

/** Bọc Apache ECharts: tạo một lần, cập nhật option khi đổi, tự co giãn, dùng đúng font của trang. */
export function EChart({ option, height = 260, label }: EChartProps) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const latest = useRef(option);

  useEffect(() => {
    const node = el.current!;
    const instance = echarts.init(node, null, { renderer: "canvas" });
    chart.current = instance;
    const fontFamily = getComputedStyle(node).fontFamily;
    instance.setOption({ textStyle: { fontFamily } });
    const ro = new ResizeObserver(() => instance.resize());
    ro.observe(node);
    // Canvas vẽ trước khi font tải xong sẽ dùng font dự phòng: vẽ lại khi font đã sẵn sàng.
    document.fonts?.ready.then(() => {
      if (chart.current === instance) {
        instance.setOption({ textStyle: { fontFamily }, ...latest.current }, true);
      }
    });
    return () => {
      ro.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    latest.current = option;
    if (chart.current && el.current) {
      chart.current.setOption({ textStyle: { fontFamily: getComputedStyle(el.current).fontFamily }, ...option }, true);
    }
  }, [option]);

  return <div ref={el} role="img" aria-label={label} style={{ width: "100%", height }} />;
}
