import styles from "./ScaleList.module.css";

export interface ScaleItem {
  color: string;
  label: string;
  note?: string;
}

/** Danh sách ô màu kèm nhãn: chú giải bản đồ và phần hướng dẫn đọc số liệu. */
export function ScaleList({ items }: { items: ScaleItem[] }) {
  return (
    <ul className={styles.list}>
      {items.map((i) => (
        <li key={i.label}>
          <i style={{ background: i.color }} />
          <span>{i.label}</span>
          {i.note && <small>{i.note}</small>}
        </li>
      ))}
    </ul>
  );
}
