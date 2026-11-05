import { LEVEL_NAMES, speiBin } from "@/lib/domain/scales";
import { fmtMonth, fmtNum, fmtPct } from "@/lib/utils/format";
import type { Mode, UnitValue } from "../../../types";
import styles from "./MapTooltip.module.css";

function Body({ mode, value }: { mode: Mode; value?: UnitValue }) {
  if (mode === "drought" && value?.d) {
    const { d } = value;
    return (
      <>
        <span className={styles.lead}>{speiBin(d.q50).label} · {fmtMonth(d.target)}</span>
        <dl>
          <div><dt>SPEI-3</dt><dd>{fmtNum(d.q50)}</dd></div>
          <div><dt>Xác suất hạn</dt><dd>{fmtPct(d.probs.drought)}</dd></div>
          <div><dt>Xác suất ẩm</dt><dd>{fmtPct(d.probs.wet)}</dd></div>
        </dl>
      </>
    );
  }
  if (mode === "salinity" && value?.s) {
    const { s } = value;
    return (
      <>
        <span className={styles.lead}>
          {s.dry ? `Nguy cơ ${LEVEL_NAMES[s.level].toLowerCase()}` : "Ngoài mùa khô"} · {fmtMonth(s.target)}
        </span>
        {s.dry && <dl><div><dt>SRI</dt><dd>{fmtNum(s.sri)}</dd></div></dl>}
      </>
    );
  }
  return <span className={styles.lead}>Đang tải…</span>;
}

export function MapTooltip({ name, mode, value, x, y, flip }: {
  name: string;
  mode: Mode;
  value?: UnitValue;
  x: number;
  y: number;
  flip: boolean;
}) {
  return (
    <div className={styles.tooltip} style={{ left: x, top: y }} data-flip={flip || undefined}>
      <strong>{name}</strong>
      <Body mode={mode} value={value} />
    </div>
  );
}
