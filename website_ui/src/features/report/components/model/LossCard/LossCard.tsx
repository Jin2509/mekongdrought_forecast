"use client";

import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { formatNumber } from "@/lib/utils/format";
import { logLossOption, lossCurveOption } from "../../../charts/loss";
import type { HorizonReport } from "../../../types";
import styles from "./LossCard.module.css";

export interface LossCardProps {
  horizons: HorizonReport[];
}

export function LossCard({ horizons }: LossCardProps) {
  const h3 = horizons.find((h) => h.h === 3);
  return (
    <div className={styles.grid}>
      <Card
        title="Training loss theo epoch"
        sub="Cross-entropy + L2 của mạng nơ-ron (Adam, lr 0,001). Đường phẳng dần là đã hội tụ."
        source="Nguồn: models/v1 (loss_curve_), qua python -m mekong.forecasting.training"
      >
        <Chart option={lossCurveOption(horizons)} height={260} label="Training loss của mạng nơ-ron theo epoch" />
        {h3 && (
          <p className={styles.note}>
            h3 dùng Logistic thuần (w = 0), hội tụ sau {h3.training.logitIterations.join(" và ")} vòng L-BFGS nên không có đường loss.
          </p>
        )}
      </Card>
      <Card
        title="Cross-entropy (log-loss) trên CV và test"
        sub="Thấp hơn là tốt. Mô hình thấp hơn Climatology ở cả ba tầm."
        source="Nguồn: reports/oof_h*.csv, reports/test_pred_h*.csv"
      >
        <Chart option={logLossOption(horizons)} height={260} label="Cross-entropy của mô hình so với Climatology" />
        <p className={styles.note}>
          {horizons.map((h) => `h${h.h}: ${formatNumber(h.training.logLoss.test)} so với ${formatNumber(h.training.logLoss.climatology)}`).join(" · ")}
        </p>
      </Card>
    </div>
  );
}
