import type { Level } from "@/lib/domain/stations";
import { MAP, type MapUnit } from "../../../lib/mapData";
import styles from "./BoundaryLayer.module.css";

/** Sông và ranh giới vẽ đè lên tỉnh: ranh 6 tỉnh mới đậm, ranh 13 tỉnh cũ mảnh hơn. */
export function BoundaryLayer({ level, hovered, selected }: { level: Level; hovered?: MapUnit; selected?: MapUnit }) {
  return (
    <>
      <path d={MAP.rivers} className={styles.river} />
      <path d={MAP.lines13} className={level === "13" ? styles.line : styles.lineFaint} />
      <path d={MAP.lines6} className={styles.lineStrong} />
      <path d={MAP.outline} className={styles.lineStrong} />
      {hovered && <path d={hovered.d} className={styles.hover} />}
      {selected && <path d={selected.d} className={styles.selectedCasing} />}
      {selected && <path d={selected.d} className={styles.selected} />}
    </>
  );
}
