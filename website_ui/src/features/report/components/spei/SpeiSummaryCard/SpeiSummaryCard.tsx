"use client";

import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { formatNumber } from "@/lib/utils/format";
import { speiSkillOption } from "../../../charts/spei";
import type { HorizonReport } from "../../../types";
import styles from "./SpeiSummaryCard.module.css";

export interface SpeiSummaryCardProps {
  horizons: HorizonReport[];
}

export function SpeiSummaryCard({ horizons }: SpeiSummaryCardProps) {
  return (
    <div className={styles.grid}>
      <Card title="Tương quan với SPEI-3 thật (cao là tốt)" source="Nguồn: reports/test_pred_h*.csv">
        <Chart option={speiSkillOption(horizons, "r")} height={240} label="Tương quan SPEI-3 dự báo với SPEI-3 thật, so với Persistence" />
      </Card>
      <Card title="Sai số RMSE so với SPEI-3 thật (thấp là tốt)" source="Nguồn: reports/test_pred_h*.csv">
        <Chart option={speiSkillOption(horizons, "rmse")} height={240} label="RMSE SPEI-3 dự báo so với SPEI-3 thật, so với Persistence" />
        <p className={styles.note}>
          SPEI-3 thật nằm trong khoảng dự báo 80%: {horizons.map((h) => `h${h.h} ${formatNumber(h.spei.coverage)}`).join(", ")} (chấp nhận 0,7–0,9).
        </p>
      </Card>
    </div>
  );
}
