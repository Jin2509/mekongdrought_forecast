import { MAP } from "../../../lib/mapData";
import styles from "./MapBaseLayers.module.css";

/** Nền không tương tác: lưới kinh vĩ, Campuchia, các tỉnh lân cận. */
export function MapBaseLayers() {
  const { width: W, height: H, graticule } = MAP;
  return (
    <>
      {graticule.lat.map((g) => <line key={g.v} x1={-W} x2={2 * W} y1={g.y} y2={g.y} className={styles.graticule} />)}
      {graticule.lon.map((g) => <line key={g.v} y1={-H} y2={2 * H} x1={g.x} x2={g.x} className={styles.graticule} />)}
      <path d={MAP.cambodia} className={styles.neighbor} />
      <path d={MAP.contextLand} className={styles.context} />
      <path d={MAP.contextLines} className={styles.contextLine} />
    </>
  );
}
