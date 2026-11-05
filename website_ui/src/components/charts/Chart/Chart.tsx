"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/Skeleton";
import type { EChartProps } from "@/components/charts/EChart";

// ECharts nặng: tải riêng, chỉ khi có đồ thị trên màn hình.
const EChart = dynamic(() => import("@/components/charts/EChart").then((m) => m.EChart), {
  ssr: false,
  loading: () => <Skeleton height={240} />,
});

export function Chart(props: EChartProps) {
  return <EChart {...props} />;
}
