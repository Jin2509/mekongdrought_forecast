import styles from "./StatTiles.module.css";

export interface StatTile {
  value: string;
  label: string;
  detail?: string;
}

export interface StatTilesProps {
  tiles: StatTile[];
  label: string;
}

/** Row of headline numbers, each with a short label and an optional detail line. */
export function StatTiles({ tiles, label }: StatTilesProps) {
  return (
    <ul className={styles.tiles} aria-label={label}>
      {tiles.map((t) => (
        <li key={t.label} className={styles.tile}>
          <span className={styles.value}>{t.value}</span>
          <span className={styles.label}>{t.label}</span>
          {t.detail && <span className={styles.detail}>{t.detail}</span>}
        </li>
      ))}
    </ul>
  );
}
