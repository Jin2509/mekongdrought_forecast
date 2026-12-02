import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import type { Metrics } from "@/lib/api/types";
import { formatNumber } from "@/lib/utils/format";
import { accuracyOption } from "../../charts/accuracy";

export interface AccuracyCardProps {
  metrics: Metrics;
}

export function AccuracyCard({ metrics }: AccuracyCardProps) {
  return (
    <Card title="Độ chính xác cân bằng theo tầm dự báo" sub={`Tập ${metrics.split}. Mục tiêu: từ ${formatNumber(metrics.target)} trở lên.`}>
      <Chart option={accuracyOption(metrics)} height={280} label="Độ chính xác cân bằng so với baseline và mục tiêu" />
    </Card>
  );
}
