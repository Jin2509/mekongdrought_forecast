"use client";

import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { rocOption } from "../../../charts/roc";
import type { HorizonReport } from "../../../types";

export interface RocCardProps {
  horizons: HorizonReport[];
}

export function RocCard({ horizons }: RocCardProps) {
  const first = horizons[0]?.roc;
  return (
    <Card
      title="Đường ROC của lớp Hạn (test)"
      sub={first ? `${first.positives} dòng Hạn, ${first.negatives} dòng không hạn. AUC càng gần 1 càng tốt.` : undefined}
      source="Nguồn: reports/test_pred_h*.csv"
    >
      <Chart option={rocOption(horizons.map((h) => ({ h: h.h, curve: h.roc })))} height={300} label="Đường ROC của lớp Hạn theo ba tầm dự báo" />
    </Card>
  );
}
