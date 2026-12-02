import { Chart } from "@/components/charts/Chart";
import { ChartKey } from "../ChartKey";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import type { History, SalinityRisk } from "@/lib/api/types";
import type { UnitSalinity } from "../../../lib/aggregate";
import { formatMonth, formatNumber } from "@/lib/utils/format";
import { FLOW_COLORS, flowOption } from "../../../charts/flow";
import { sriPartsOption } from "../../../charts/sriParts";
import { HISTORY_MONTHS } from "../../../hooks/useUnitDetail";
import { SriMeter } from "../SriMeter";
import styles from "./SalinityCards.module.css";

export interface SalinityCardsProps {
  salinity: UnitSalinity;
  risk: SalinityRisk;
  flow?: History;
  month: string;
}

export function SalinityCards({ salinity, risk, flow, month }: SalinityCardsProps) {
  const { thresholds } = risk;
  return (
    <div className={styles.grid}>
      <Card title={`Chỉ số rủi ro mặn tháng ${formatMonth(salinity.target)}`}
            sub={`Ngưỡng tính trên mùa khô giai đoạn huấn luyện: trung bình từ ${formatNumber(thresholds.p60)}, cao từ ${formatNumber(thresholds.p85)}.`}>
        <SriMeter salinity={salinity} thresholds={thresholds} />
        {salinity.isDrySeason && (
          <Chart option={sriPartsOption(salinity, risk.labels)} height={150} label="Các thành phần của chỉ số rủi ro mặn" />
        )}
      </Card>
      <Card title="Dị thường lưu lượng sông Mekong"
            sub={`Chuẩn hoá theo tháng, ${HISTORY_MONTHS} tháng đến ${formatMonth(month)}. Dưới 0 là ít nước hơn bình thường, mặn dễ lấn sâu.`}
            source="Nguồn: GloFAS (Open-Meteo Flood API)">
        <ChartKey items={[
          { label: "Tân Châu", color: FLOW_COLORS[0], shape: "line" },
          { label: "Kratie", color: FLOW_COLORS[1], shape: "line" },
        ]} />
        {flow ? <Chart option={flowOption(flow)} height={260} label="Dị thường lưu lượng Tân Châu và Kratie" /> : <Skeleton height={260} />}
      </Card>
    </div>
  );
}
