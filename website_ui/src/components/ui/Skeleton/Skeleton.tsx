import styles from "./Skeleton.module.css";

export interface SkeletonProps {
  height?: number | string;
}

/** Placeholder block shown while data or a lazy chunk loads. */
export function Skeleton({ height = 220 }: SkeletonProps) {
  return <div className={styles.skeleton} style={{ height }} aria-hidden="true" />;
}
