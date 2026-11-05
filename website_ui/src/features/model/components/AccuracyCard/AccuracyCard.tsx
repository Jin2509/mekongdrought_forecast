import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import type { Metrics } from "@/lib/api/types";
import { fmtNum } from "@/lib/utils/format";
import { accuracyOption } from "../../charts/accuracy";

export function AccuracyCard({ metrics }: { metrics: Metrics }) {
  return (
    <Card title="Độ chính xác cân bằng theo tầm dự báo" sub={`Tập ${metrics.split}. Mục tiêu: từ ${fmtNum(metrics.target)} trở lên.`}>
      <Chart option={accuracyOption(metrics)} height={280} label="Độ chính xác cân bằng so với baseline và mục tiêu" />
    </Card>
  );
}
