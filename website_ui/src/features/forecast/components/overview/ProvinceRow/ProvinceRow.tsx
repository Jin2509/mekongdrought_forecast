import { Icon } from "@/components/ui/Icon";
import { LEVEL_NAMES, speiBin } from "@/lib/domain/scales";
import { fmtNum, fmtPct } from "@/lib/utils/format";
import { unitFill } from "../../../lib/unitDisplay";
import type { Mode, UnitValue } from "../../../types";
import styles from "./ProvinceRow.module.css";

export function ProvinceRow({ name, mode, value, onClick }: { name: string; mode: Mode; value?: UnitValue; onClick: () => void }) {
  return (
    <li>
      <button type="button" className={styles.row} onClick={onClick}>
        <i style={{ background: unitFill(mode, value) }} />
        <span className={styles.name}>{name}</span>
        <span className={styles.value}>
          {mode === "drought" && value?.d && (
            <>{speiBin(value.d.q50).label} <small>{fmtNum(value.d.q50)} · hạn {fmtPct(value.d.probs.drought)}</small></>
          )}
          {mode === "salinity" && value?.s && (value.s.dry
            ? <>{LEVEL_NAMES[value.s.level]} <small>SRI {fmtNum(value.s.sri)}</small></>
            : "Ngoài mùa khô")}
        </span>
        <Icon name="chevronRight" size={16} />
      </button>
    </li>
  );
}
