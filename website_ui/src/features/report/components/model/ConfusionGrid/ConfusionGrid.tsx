"use client";

import { Chart } from "@/components/charts/Chart";
import { confusionOption } from "@/components/charts/confusion";
import { Card } from "@/components/ui/Card";
import { ForecastClass } from "@/lib/domain/enums";
import { FORECAST_CLASS_LABELS } from "@/locales/vi";
import type { HorizonReport } from "../../../types";
import styles from "./ConfusionGrid.module.css";

const CLASS_NAMES = [ForecastClass.Drought, ForecastClass.Normal, ForecastClass.Wet].map((c) => FORECAST_CLASS_LABELS[c]);

export interface ConfusionGridProps {
  horizons: HorizonReport[];
}

export function ConfusionGrid({ horizons }: ConfusionGridProps) {
  return (
    <Card
      title="Ma trận nhầm lẫn trên tập test"
      sub="Mỗi ô là số dòng (trạm × tháng). Màu đậm là tỉ lệ cao trong hàng; đường chéo đậm là đoán đúng nhiều."
      source="Nguồn: reports/test_results.json"
    >
      <div className={styles.grid}>
        {horizons.map((h) => (
          <Chart
            key={h.h}
            option={confusionOption({ h: h.h, confusion: h.test.confusion, recall: h.test.recall, balanced_accuracy: h.test.ba }, CLASS_NAMES)}
            height={260}
            label={`Ma trận nhầm lẫn trên tập test khi dự báo trước ${h.h} tháng`}
          />
        ))}
      </div>
    </Card>
  );
}
