import { MapLayer } from "@/lib/domain/enums";
import { SALINITY_LEVEL_COLORS, SALINITY_LEVELS_DESCENDING, SPEI_DOMAIN, SPEI_RAMP } from "@/lib/domain/scales";
import { formatNumber } from "@/lib/utils/format";
import { OFF_SEASON_LABEL, SALINITY_LEVEL_LABELS } from "@/locales/vi";
import styles from "./MapLegend.module.css";

const [DOMAIN_MIN, DOMAIN_MAX] = SPEI_DOMAIN;
const toPercent = (spei: number): number => ((spei - DOMAIN_MIN) / (DOMAIN_MAX - DOMAIN_MIN)) * 100;
const GRADIENT = `linear-gradient(to right, ${SPEI_RAMP.map(([v, c]) => `${c} ${toPercent(v).toFixed(2)}%`).join(", ")})`;
const TICKS = [-2, -1, 0, 1, 2];
// Three broad groups sit above the ramp; extreme, severe and moderate drought read from the shade and the ticks.
const GROUPS = [
  { label: "Hạn", from: DOMAIN_MIN, to: -1 },
  { label: "Bình thường", from: -1, to: 1 },
  { label: "Ẩm", from: 1, to: DOMAIN_MAX },
];

export interface MapLegendProps {
  layer: MapLayer;
}

/** Horizontal legend: a continuous ramp for SPEI, discrete swatches for the salinity levels. */
export function MapLegend({ layer }: MapLegendProps) {
  if (layer === MapLayer.Salinity) {
    return (
      <div className={styles.legend} aria-label="Chú giải nguy cơ mặn">
        <span className={styles.title}>Nguy cơ mặn <em>SRI</em></span>
        <ul className={styles.chips}>
          {[...SALINITY_LEVELS_DESCENDING].reverse().map((level) => (
            <li key={level}><i style={{ background: SALINITY_LEVEL_COLORS[level] }} />{SALINITY_LEVEL_LABELS[level]}</li>
          ))}
          <li><i className={styles.off} />{OFF_SEASON_LABEL}</li>
        </ul>
      </div>
    );
  }
  return (
    <div className={styles.legend} aria-label="Chú giải mức hạn">
      <span className={styles.title}>SPEI-3 dự báo <em>trung vị</em></span>
      <div className={styles.scale}>
        <div className={styles.classes} aria-hidden>
          {GROUPS.map((group) => (
            <span key={group.label} style={{ left: `${toPercent(group.from)}%`, width: `${toPercent(group.to) - toPercent(group.from)}%` }}>
              {group.label}
            </span>
          ))}
        </div>
        <div className={styles.bar} style={{ background: GRADIENT }} />
        <div className={styles.ticks}>
          {TICKS.map((tick) => (
            <span key={tick} style={{ left: `${toPercent(tick)}%` }}>{formatNumber(tick, 0)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
