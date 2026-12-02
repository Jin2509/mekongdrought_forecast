import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import type { Metrics } from "@/lib/api/types";
import { confusionOption } from "@/components/charts/confusion";
import styles from "./ConfusionCard.module.css";

export interface ConfusionCardProps {
  metrics: Metrics;
}

export function ConfusionCard({ metrics }: ConfusionCardProps) {
  return (
    <Card title="Ma trận nhầm lẫn" sub="Mỗi ô là số mẫu. Màu đậm là tỉ lệ cao trong hàng; đường chéo đậm nghĩa là đoán đúng nhiều.">
      <div className={styles.grid}>
        {metrics.horizons.map((h) => (
          <Chart key={h.h} option={confusionOption(h, metrics.classes)} height={260} label={`Ma trận nhầm lẫn khi dự báo trước ${h.h} tháng`} />
        ))}
      </div>
    </Card>
  );
}
