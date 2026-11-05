import type { UnitDrought, UnitSalinity } from "@/lib/domain/aggregate";
import { CLASS_COLORS, LEVEL_COLORS, LEVEL_NAMES, speiBin } from "@/lib/domain/scales";
import { fmtMonth, fmtNum, fmtPct } from "@/lib/utils/format";
import styles from "./StatTiles.module.css";

function StatTile({ label, color, value, note }: { label: string; color: string; value: string; note: string }) {
  return (
    <div className={styles.tile}>
      <span className={styles.label}>{label}</span>
      <strong><i style={{ background: color }} />{value}</strong>
      <small>{note}</small>
    </div>
  );
}

/** Ba con số người đọc cần trước tiên. */
export function StatTiles({ current, salinity }: { current: UnitDrought; salinity: UnitSalinity }) {
  const bin = speiBin(current.q50);
  return (
    <div className={styles.tiles}>
      <StatTile label={`Mức hạn tháng ${fmtMonth(current.target)}`} color={bin.color} value={bin.label} note={`SPEI-3 ${fmtNum(current.q50)}`} />
      <StatTile label="Xác suất hạn" color={CLASS_COLORS[0]} value={fmtPct(current.probs.drought)} note={`Ẩm ${fmtPct(current.probs.wet)}`} />
      <StatTile
        label="Nguy cơ mặn"
        color={salinity.dry ? LEVEL_COLORS[salinity.level] : LEVEL_COLORS.off}
        value={salinity.dry ? LEVEL_NAMES[salinity.level] : "Ngoài mùa khô"}
        note={salinity.dry ? `SRI ${fmtNum(salinity.sri)}` : "Tháng 6 đến 11"}
      />
    </div>
  );
}
