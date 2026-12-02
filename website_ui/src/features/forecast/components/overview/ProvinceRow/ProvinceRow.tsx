import { Icon } from "@/components/ui/Icon";
import type { SriThresholds } from "@/lib/api/types";
import { MapLayer, SalinityLevel } from "@/lib/domain/enums";
import { SALINITY_LEVEL_COLORS, speiColor } from "@/lib/domain/scales";
import { formatNumber, formatPercent } from "@/lib/utils/format";
import { OFF_SEASON_DETAIL_LABEL, SALINITY_LEVEL_LABELS } from "@/locales/vi";
import type { UnitValue } from "../../../types";
import styles from "./ProvinceRow.module.css";

/** Axis ranges of the dot strips; values outside are clamped to the edges. */
const SPEI_AXIS: readonly [number, number] = [-3, 3];
const SRI_AXIS: readonly [number, number] = [-1.5, 2.5];
/** A drought probability at or above this share is highlighted. */
const HIGH_DROUGHT_PROBABILITY = 0.4;

const toPercent = (value: number, [min, max]: readonly [number, number]): string =>
  `${Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))}%`;

/** SPEI strip: ticks at 0 and ±1, a bar for the 10–90 % range and a dot for the median. */
function SpeiStrip({ q10, q50, q90 }: { q10: number; q50: number; q90: number }) {
  const at = (value: number): string => toPercent(value, SPEI_AXIS);
  return (
    <span className={styles.strip} aria-hidden>
      <span className={styles.zoneDry} style={{ left: 0, width: at(-1) }} />
      <span className={styles.zoneWet} style={{ left: at(1), right: 0 }} />
      <span className={styles.tick} style={{ left: at(-1) }} />
      <span className={styles.zero} style={{ left: at(0) }} />
      <span className={styles.tick} style={{ left: at(1) }} />
      <span className={styles.range} style={{ left: at(q10), width: `calc(${at(q90)} - ${at(q10)})` }} />
      <span className={styles.dot} style={{ left: at(q50), background: speiColor(q50) }} />
    </span>
  );
}

/** SRI strip with ticks at the medium (p60) and high (p85) thresholds. */
function SriStrip({ sri, color, thresholds }: { sri: number; color: string; thresholds?: SriThresholds }) {
  const at = (value: number): string => toPercent(value, SRI_AXIS);
  return (
    <span className={styles.strip} aria-hidden>
      {thresholds && <span className={styles.zoneDry} style={{ left: at(thresholds.p85), right: 0 }} />}
      {thresholds && <span className={styles.tick} style={{ left: at(thresholds.p60) }} />}
      {thresholds && <span className={styles.tick} style={{ left: at(thresholds.p85) }} />}
      <span className={styles.dot} style={{ left: at(sri), background: color }} />
    </span>
  );
}

export interface ProvinceRowProps {
  name: string;
  layer: MapLayer;
  value?: UnitValue;
  thresholds?: SriThresholds;
  onClick: () => void;
}

export function ProvinceRow({ name, layer, value, thresholds, onClick }: ProvinceRowProps) {
  const drought = value?.drought;
  const salinity = value?.salinity;
  return (
    <li>
      <button type="button" className={styles.row} onClick={onClick}>
        <span className={styles.name}>{name}</span>
        {layer === MapLayer.Drought && drought && (
          <>
            <SpeiStrip q10={drought.q10} q50={drought.q50} q90={drought.q90} />
            <span className={styles.num}>{formatNumber(drought.q50)}</span>
            <span className={styles.num} data-hot={drought.probs.drought >= HIGH_DROUGHT_PROBABILITY || undefined}>
              {formatPercent(drought.probs.drought)}
            </span>
          </>
        )}
        {layer === MapLayer.Salinity && salinity && (salinity.isDrySeason ? (
          <>
            <SriStrip sri={salinity.sri} color={SALINITY_LEVEL_COLORS[salinity.level]} thresholds={thresholds} />
            <span className={styles.num}>{formatNumber(salinity.sri)}</span>
            <span className={styles.level} style={{ background: SALINITY_LEVEL_COLORS[salinity.level] }}
                  data-dark={salinity.level === SalinityLevel.High || undefined}>
              {SALINITY_LEVEL_LABELS[salinity.level]}
            </span>
          </>
        ) : (
          <span className={styles.off}>{OFF_SEASON_DETAIL_LABEL}</span>
        ))}
        <Icon name="chevronRight" size={14} />
      </button>
    </li>
  );
}
