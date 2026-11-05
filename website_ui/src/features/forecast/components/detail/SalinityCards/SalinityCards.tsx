import { Chart } from "@/components/charts/Chart";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import type { History, SalinityRisk } from "@/lib/api/types";
import type { UnitSalinity } from "@/lib/domain/aggregate";
import { fmtMonth, fmtNum } from "@/lib/utils/format";
import { flowOption } from "../../../charts/flow";
import { sriPartsOption } from "../../../charts/sriParts";
import { HIST_MONTHS } from "../../../hooks/useUnitDetail";
import { SriMeter } from "../SriMeter";
import styles from "./SalinityCards.module.css";

export function SalinityCards({ salinity, risk, flow, month }: {
  salinity: UnitSalinity;
  risk: SalinityRisk;
  flow: History | null;
  month: string;
}) {
  const { thresholds } = risk;
  return (
    <div className={styles.grid}>
      <Card title={`Chỉ số rủi ro mặn tháng ${fmtMonth(salinity.target)}`}
            sub={`Ngưỡng tính trên mùa khô giai đoạn huấn luyện: trung bình từ ${fmtNum(thresholds.p60)}, cao từ ${fmtNum(thresholds.p85)}.`}>
        <SriMeter salinity={salinity} thresholds={thresholds} />
        {salinity.dry && <Chart option={sriPartsOption(salinity, risk.labels)} height={150} label="Các thành phần của chỉ số rủi ro mặn" />}
      </Card>
      <Card title="Dị thường lưu lượng sông" sub={`Tân Châu và Kratie, chuẩn hoá theo tháng, ${HIST_MONTHS} tháng đến ${fmtMonth(month)}.`}>
        {flow ? <Chart option={flowOption(flow)} height={260} label="Dị thường lưu lượng Tân Châu và Kratie" /> : <Skeleton height={260} />}
      </Card>
    </div>
  );
}
