import styles from "./ScaleList.module.css";

export interface ScaleItem {
  color: string;
  label: string;
  note?: string;
}

export interface ScaleListProps {
  items: ScaleItem[];
}

/** Colour swatches with labels and an optional value range, used in the "how to read the data" guide. */
export function ScaleList({ items }: ScaleListProps) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.label}>
          <i style={{ background: item.color }} />
          <span>{item.label}</span>
          {item.note && <small>{item.note}</small>}
        </li>
      ))}
    </ul>
  );
}
