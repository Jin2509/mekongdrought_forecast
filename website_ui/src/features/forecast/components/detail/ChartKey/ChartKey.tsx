import styles from "./ChartKey.module.css";

export type KeyShape = "line" | "dashed" | "band" | "diamond" | "box";

export interface KeyItem {
  label: string;
  color: string;
  shape: KeyShape;
}

export interface ChartKeyProps {
  items: KeyItem[];
}

/** HTML key placed above a chart: easier to read than a canvas legend and available to screen readers. */
export function ChartKey({ items }: ChartKeyProps) {
  return (
    <ul className={styles.key}>
      {items.map((item) => (
        <li key={item.label}>
          <i data-shape={item.shape} style={{ color: item.color }} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
