import type { Horizon } from "@/lib/api/types";
import type { UnitSalinity } from "../../../lib/aggregate";
import { droughtLevelOf, OFF_SEASON_COLOR, SALINITY_LEVEL_COLORS, speiColor } from "@/lib/domain/scales";
import { formatMonth, formatNumber, formatPercent } from "@/lib/utils/format";
import { DROUGHT_LEVEL_LABELS, SALINITY_LEVEL_LABELS } from "@/locales/vi";
import type { UnitForecast } from "../../../types";
import styles from "./HorizonStrip.module.css";

export interface HorizonStripProps {
  forecast: UnitForecast;
  salinityByHorizon: (UnitSalinity | undefined)[];
  h: number;
  onHorizonChange: (h: Horizon) => void;
}

const isHorizon = (value: number): value is Horizon => value === 1 || value === 2 || value === 3;

/** The three forecast months side by side, like a daily forecast row; picking one also changes the map. */
export function HorizonStrip({ forecast, salinityByHorizon, h, onHorizonChange }: HorizonStripProps) {
  return (
    <div className={styles.strip} role="radiogroup" aria-label="Ba tháng dự báo">
      {forecast.horizons.map((horizon, i) => {
        const salinity = salinityByHorizon[i];
        const isDry = salinity?.isDrySeason === true;
        return (
          <button key={horizon.h} type="button" role="radio" aria-checked={horizon.h === h} className={styles.cell}
                  onClick={() => { if (isHorizon(horizon.h)) onHorizonChange(horizon.h); }}>
            <span className={styles.month}>{formatMonth(horizon.target)}</span>
            <span className={styles.swatch} style={{ background: speiColor(horizon.q50) }} />
            <strong className={styles.value}>{formatNumber(horizon.q50)}</strong>
            <span className={styles.cls}>{DROUGHT_LEVEL_LABELS[droughtLevelOf(horizon.q50)]}</span>
            <span className={styles.meta}>Hạn <b>{formatPercent(horizon.probs.drought)}</b></span>
            <span className={styles.meta}>
              <i style={{ background: isDry && salinity ? SALINITY_LEVEL_COLORS[salinity.level] : OFF_SEASON_COLOR }} />
              Mặn {isDry && salinity ? SALINITY_LEVEL_LABELS[salinity.level].toLowerCase() : "–"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
