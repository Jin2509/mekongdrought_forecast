"use client";

import { BarChart, CustomChart, HeatmapChart, LineChart, ScatterChart } from "echarts/charts";
import {
  DataZoomInsideComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, TitleComponent,
  TooltipComponent, VisualMapComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";

echarts.use([
  BarChart, CustomChart, HeatmapChart, LineChart, ScatterChart, DataZoomInsideComponent, GridComponent, LegendComponent,
  MarkAreaComponent, MarkLineComponent, TitleComponent, TooltipComponent, VisualMapComponent, CanvasRenderer,
]);

export interface EChartProps {
  /** An ECharts option object, usually built by a pure function in a feature's `charts/` folder. */
  option: object;
  height?: number;
  /** Accessible description of the chart. */
  label: string;
}

/** Apache ECharts wrapper: created once, updated when `option` changes, resized with its container, using the page font. */
export function EChart({ option, height = 260, label }: EChartProps) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const latestOption = useRef(option);

  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const instance = echarts.init(node, null, { renderer: "canvas" });
    chart.current = instance;
    const fontFamily = getComputedStyle(node).fontFamily;
    instance.setOption({ textStyle: { fontFamily } });
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(node);
    // A canvas drawn before the web font loads uses the fallback font, so redraw once fonts are ready.
    document.fonts?.ready.then(() => {
      if (chart.current === instance) {
        instance.setOption({ textStyle: { fontFamily }, ...latestOption.current }, true);
      }
    });
    return () => {
      observer.disconnect();
      instance.dispose();
      chart.current = null;
    };
  }, []);

  useEffect(() => {
    latestOption.current = option;
    if (chart.current && container.current) {
      chart.current.setOption({ textStyle: { fontFamily: getComputedStyle(container.current).fontFamily }, ...option }, true);
    }
  }, [option]);

  return <div ref={container} role="img" aria-label={label} style={{ width: "100%", height }} />;
}
