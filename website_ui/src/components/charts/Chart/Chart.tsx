"use client";

import dynamic from "next/dynamic";
import type { EChartProps } from "@/components/charts/EChart";
import { Skeleton } from "@/components/ui/Skeleton";

// ECharts is large: load it as a separate chunk, only when a chart is on screen.
const EChart = dynamic(() => import("@/components/charts/EChart").then((m) => m.EChart), {
  ssr: false,
  loading: () => <Skeleton height={240} />,
});

export type ChartProps = EChartProps;

/** Lazy-loading chart; see `EChart` for the props. */
export function Chart(props: ChartProps) {
  return <EChart {...props} />;
}
