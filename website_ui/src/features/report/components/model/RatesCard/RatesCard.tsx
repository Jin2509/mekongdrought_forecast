"use client";

import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { formatNumber } from "@/lib/utils/format";
import { ratesOption } from "../../../charts/rates";
import type { HorizonReport } from "../../../types";
import styles from "./RatesCard.module.css";

export interface RatesCardProps {
  horizons: HorizonReport[];
}

export function RatesCard({ horizons }: RatesCardProps) {
  const h1 = horizons.find((h) => h.h === 1);
  return (
    <Card
      title="Các độ đo tỉ lệ trên tập test"
      sub="Recall Hạn chính là POD. FAR là tỉ lệ cảnh báo hạn bị sai, thấp là tốt."
      source="Nguồn: reports/test_results.json"
    >
      <Chart option={ratesOption(horizons)} height={300} label="Recall từng lớp, FAR, CSI, accuracy và balanced accuracy theo tầm dự báo" />
      {h1 && (
        <p className={styles.note}>
          Mô hình ưu tiên bắt hạn: h1 bắt được {formatNumber(h1.test.pod)} số tháng hạn nhưng FAR {formatNumber(h1.test.far)}.
          Accuracy thấp hơn balanced accuracy vì lớp Bình thường chiếm đa số.
        </p>
      )}
    </Card>
  );
}
