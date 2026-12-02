"use client";

import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import type { SalinityReport } from "@/lib/api/types";
import { formatNumber, formatPercent } from "@/lib/utils/format";
import { sriYearsOption } from "../../../charts/salinity";
import styles from "./SriCard.module.css";

export interface SriCardProps {
  salinity: SalinityReport;
}

/** SRI qualitative check: high-risk share per dry season, with the two historical salinity years highlighted. */
export function SriCard({ salinity }: SriCardProps) {
  const normal = salinity.years.filter((y) => !y.isEvent && y.highShare !== null);
  const normalMean = normal.length ? normal.reduce((s, y) => s + (y.highShare ?? 0), 0) / normal.length : null;
  return (
    <Card
      title="Tỉ lệ ô mức Cao, tháng 2–4, 5 tỉnh ven biển"
      sub={
        <>
          Màu cam là hai năm mặn lịch sử. {salinity.events.map((e) => `${e.year}: ${e.highShare === null ? "—" : formatPercent(e.highShare)}`).join(", ")}
          {normalMean !== null && <>; trung bình các năm còn lại: {formatPercent(normalMean)}</>}.
          {" "}Ngưỡng mức Vừa {formatNumber(salinity.p60)}, mức Cao {formatNumber(salinity.p85)} (phân vị 60 và 85 của {salinity.n} giá trị SRI mùa khô ngoài lượt).
        </>
      }
      source="Nguồn: reports/sri_check.json (python -m mekong.salinity.sri --check). Bến Tre, Trà Vinh, Sóc Trăng, Bạc Liêu, Cà Mau; dự báo h1 ngoài lượt."
    >
      <Chart option={sriYearsOption(salinity.years)} height={260} label="Tỉ lệ ô mức rủi ro mặn Cao theo năm" />
      <p className={styles.note}>
        Ngưỡng được ước lượng trên chính giai đoạn 2010–2021 có chứa hai năm mặn, nên đây là kiểm tra định tính, không phải kiểm chứng độc lập.
      </p>
    </Card>
  );
}
