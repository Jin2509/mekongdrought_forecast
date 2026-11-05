import type { SriThresholds } from "@/lib/api/types";
import type { UnitSalinity } from "@/lib/domain/aggregate";
import { LEVEL_COLORS, LEVEL_NAMES } from "@/lib/domain/scales";
import { fmtNum } from "@/lib/utils/format";
import styles from "./SriMeter.module.css";

const MIN = -1.5;
const MAX = 2.5;
const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - MIN) / (MAX - MIN)) * 100))}%`;

/** Con số là chính, thanh ba vùng cho biết nó đang ở đâu so với hai ngưỡng. */
export function SriMeter({ salinity, thresholds }: { salinity: UnitSalinity; thresholds: SriThresholds }) {
  if (!salinity.dry) {
    return <p className={styles.off}>Tháng này nằm ngoài mùa khô (tháng 6 đến 11), chỉ số mặn không được tính.</p>;
  }
  return (
    <div className={styles.meter}>
      <p className={styles.value}>
        {fmtNum(salinity.sri)} <span>{LEVEL_NAMES[salinity.level]}</span>
      </p>
      <div className={styles.track} role="img" aria-label={`Chỉ số ${fmtNum(salinity.sri)}, mức ${LEVEL_NAMES[salinity.level]}`}>
        <i style={{ left: 0, width: pos(thresholds.p60), background: LEVEL_COLORS.low }} />
        <i style={{ left: pos(thresholds.p60), right: `calc(100% - ${pos(thresholds.p85)})`, background: LEVEL_COLORS.medium }} />
        <i style={{ left: pos(thresholds.p85), right: 0, background: LEVEL_COLORS.high }} />
        <b style={{ left: pos(salinity.sri) }} />
      </div>
      <div className={styles.scale}>
        <span>Thấp</span><span>Trung bình</span><span>Cao</span>
      </div>
    </div>
  );
}
