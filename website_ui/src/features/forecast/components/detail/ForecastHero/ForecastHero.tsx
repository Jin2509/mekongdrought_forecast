import type { UnitDrought, UnitSalinity } from "../../../lib/aggregate";
import {
  DROUGHT_LEVEL_COLORS, DROUGHT_LEVEL_TEXT_COLORS, droughtLevelOf, FORECAST_CLASS_COLORS, FORECAST_CLASSES,
  SALINITY_LEVEL_COLORS, SALINITY_LEVEL_TEXT_COLORS,
} from "@/lib/domain/scales";
import { formatMonth, formatNumber, formatPercent } from "@/lib/utils/format";
import { DROUGHT_LEVEL_LABELS, FORECAST_CLASS_LABELS, SALINITY_LEVEL_LABELS } from "@/locales/vi";
import styles from "./ForecastHero.module.css";

/** Minimum flex share of a probability label, so small classes keep a readable label. */
const MIN_LABEL_SHARE = 0.16;

export interface ForecastHeroProps {
  current: UnitDrought;
  salinity?: UnitSalinity;
  h: number;
}

/** The headline figure, set large like the temperature in a weather app, with class probabilities and salinity risk. */
export function ForecastHero({ current, salinity, h }: ForecastHeroProps) {
  const level = droughtLevelOf(current.q50);
  return (
    <section className={styles.hero} aria-label="Dự báo chính">
      <p className={styles.eyebrow}>Dự báo tháng {formatMonth(current.target)} · trước {h} tháng</p>
      <div className={styles.main}>
        <span className={styles.big}>{formatNumber(current.q50)}</span>
        <div className={styles.side}>
          <span className={styles.chip} style={{ background: DROUGHT_LEVEL_COLORS[level], color: DROUGHT_LEVEL_TEXT_COLORS[level] }}>
            {DROUGHT_LEVEL_LABELS[level]}
          </span>
          <small>SPEI-3 trung vị · khoảng 10–90%: {formatNumber(current.q10, 1)} đến {formatNumber(current.q90, 1)}</small>
        </div>
      </div>

      <div className={styles.probs}>
        <div className={styles.probLabels}>
          {FORECAST_CLASSES.map((forecastClass) => (
            <span key={forecastClass} style={{ flexGrow: Math.max(current.probs[forecastClass], MIN_LABEL_SHARE) }}>
              {FORECAST_CLASS_LABELS[forecastClass]} <b>{formatPercent(current.probs[forecastClass])}</b>
            </span>
          ))}
        </div>
        <div className={styles.probBar} role="img"
             aria-label={FORECAST_CLASSES.map((forecastClass) => `${FORECAST_CLASS_LABELS[forecastClass]} ${formatPercent(current.probs[forecastClass])}`).join(", ")}>
          {FORECAST_CLASSES.map((forecastClass) => (
            <i key={forecastClass} style={{ flexGrow: current.probs[forecastClass], background: FORECAST_CLASS_COLORS[forecastClass] }} />
          ))}
        </div>
      </div>

      {salinity && (
        <div className={styles.salinity}>
          <span className={styles.salLabel}>Nguy cơ mặn</span>
          {salinity.isDrySeason ? (
            <>
              <span className={styles.chip}
                    style={{ background: SALINITY_LEVEL_COLORS[salinity.level], color: SALINITY_LEVEL_TEXT_COLORS[salinity.level] }}>
                {SALINITY_LEVEL_LABELS[salinity.level]}
              </span>
              <span className={styles.salValue}>SRI {formatNumber(salinity.sri)}</span>
            </>
          ) : (
            <span className={styles.salValue}>Ngoài mùa khô, không tính chỉ số mặn</span>
          )}
        </div>
      )}
    </section>
  );
}
