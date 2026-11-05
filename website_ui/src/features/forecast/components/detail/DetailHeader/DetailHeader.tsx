import { Icon } from "@/components/ui/Icon";
import { STATION_BY_ID, type Unit } from "@/lib/domain/stations";
import { fmtMonth } from "@/lib/utils/format";
import styles from "./DetailHeader.module.css";

export function DetailHeader({ unit, month, onClose }: { unit: Unit; month: string; onClose: () => void }) {
  const { members } = unit;
  const coastal = members.some((id) => STATION_BY_ID[id].coastal);
  return (
    <header className={styles.head}>
      <div>
        <p className={styles.kicker}>{coastal ? "Có vùng ven biển" : "Nội đồng"} · phát hành {fmtMonth(month)}</p>
        <h1>{unit.name}</h1>
        {members.length > 1 && <p className={styles.hint}>Gồm dữ liệu: {members.map((id) => STATION_BY_ID[id].name).join(", ")}</p>}
      </div>
      <button type="button" className={styles.close} onClick={onClose} aria-label="Đóng, về danh sách toàn vùng">
        <Icon name="close" size={18} />
      </button>
    </header>
  );
}
