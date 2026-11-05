import styles from "./Skeleton.module.css";

export function Skeleton({ height = 220 }: { height?: number | string }) {
  return <div className={styles.skeleton} style={{ height }} aria-hidden="true" />;
}
