"use client";

import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { comparisonOption } from "../../../charts/comparison";
import type { HorizonReport } from "../../../types";

export interface ComparisonCardProps {
  horizons: HorizonReport[];
  target: number;
}

export function ComparisonCard({ horizons, target }: ComparisonCardProps) {
  return (
    <Card
      title="Balanced accuracy: CV, test và hai baseline"
      sub="Thanh sai số là khoảng tin cậy 95% (bootstrap theo tháng). Test gần CV, nên mô hình không quá khớp."
      source="Nguồn: reports/cv_selected.json, reports/test_results.json"
    >
      <Chart option={comparisonOption(horizons, target)} height={300} label="Balanced accuracy của mô hình trên CV và test so với Persistence và Climatology" />
    </Card>
  );
}
