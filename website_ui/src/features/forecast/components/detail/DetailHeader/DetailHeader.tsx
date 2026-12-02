import { Icon } from "@/components/ui/Icon";
import { ShareButton } from "@/components/ui/ShareButton";
import { STATION_BY_ID, type Unit } from "@/lib/domain/stations";
import { formatMonth } from "@/lib/utils/format";
import styles from "./DetailHeader.module.css";

export interface DetailHeaderProps {
  unit: Unit;
  month: string;
  onClose: () => void;
}

export function DetailHeader({ unit, month, onClose }: DetailHeaderProps) {
  const { members } = unit;
  const isCoastal = members.some((id) => STATION_BY_ID[id]?.coastal);
  return (
    <header className={styles.head}>
      <div className={styles.bar}>
        <button type="button" className={styles.back} onClick={onClose}>
          <Icon name="chevronLeft" size={15} /> Toàn vùng
        </button>
        <div className={styles.tools}>
          <ShareButton isIconOnly label="Chia sẻ tỉnh này" title={`Dự báo hạn mặn ${unit.name}`} />
          <button type="button" className={styles.close} onClick={onClose} aria-label="Đóng, về danh sách toàn vùng">
            <Icon name="close" size={17} />
          </button>
        </div>
      </div>
      <h1>{unit.name}</h1>
      <p className={styles.meta}>
        {isCoastal ? "Có vùng ven biển" : "Nội đồng"} · phát hành {formatMonth(month)}
        {members.length > 1 && <> · gồm {members.map((id) => STATION_BY_ID[id]?.name ?? id).join(", ")}</>}
      </p>
    </header>
  );
}
