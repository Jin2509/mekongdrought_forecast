import type { SriThresholds } from "@/lib/api/types";
import type { UnitSalinity } from "../../../lib/aggregate";
import { SalinityLevel } from "@/lib/domain/enums";
import { SALINITY_LEVEL_COLORS } from "@/lib/domain/scales";
import { formatNumber } from "@/lib/utils/format";
import { SALINITY_LEVEL_LABELS } from "@/locales/vi";
import styles from "./SriMeter.module.css";

/** SRI range shown on the meter; values outside are clamped to the ends. */
const METER_MIN = -1.5;
const METER_MAX = 2.5;
const toPercent = (value: number): string =>
  `${Math.min(100, Math.max(0, ((value - METER_MIN) / (METER_MAX - METER_MIN)) * 100))}%`;

export interface SriMeterProps {
  salinity: UnitSalinity;
  thresholds: SriThresholds;
}

/** The SRI value first, then a three-zone track showing where it sits relative to the two thresholds. */
export function SriMeter({ salinity, thresholds }: SriMeterProps) {
  if (!salinity.isDrySeason) {
    return <p className={styles.off}>Tháng này nằm ngoài mùa khô (tháng 6 đến 11), chỉ số mặn không được tính.</p>;
  }
  return (
    <div className={styles.meter}>
      <p className={styles.value}>
        {formatNumber(salinity.sri)} <span>{SALINITY_LEVEL_LABELS[salinity.level]}</span>
      </p>
      <div className={styles.track} role="img"
           aria-label={`Chỉ số ${formatNumber(salinity.sri)}, mức ${SALINITY_LEVEL_LABELS[salinity.level]}`}>
        <i style={{ left: 0, width: toPercent(thresholds.p60), background: SALINITY_LEVEL_COLORS[SalinityLevel.Low] }} />
        <i style={{
          left: toPercent(thresholds.p60), right: `calc(100% - ${toPercent(thresholds.p85)})`,
          background: SALINITY_LEVEL_COLORS[SalinityLevel.Medium],
        }} />
        <i style={{ left: toPercent(thresholds.p85), right: 0, background: SALINITY_LEVEL_COLORS[SalinityLevel.High] }} />
        <b style={{ left: toPercent(salinity.sri) }} />
      </div>
      <div className={styles.scale}>
        {[SalinityLevel.Low, SalinityLevel.Medium, SalinityLevel.High].map((level) => (
          <span key={level}>{SALINITY_LEVEL_LABELS[level]}</span>
        ))}
      </div>
    </div>
  );
}
