import styles from "./Mascot.module.css";

export type MascotMood = "happy" | "worried";

const RAYS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i * Math.PI) / 4;
  const at = (radius: number) =>
    `${(30 + Math.cos(angle) * radius).toFixed(1)} ${(32 + Math.sin(angle) * radius).toFixed(1)}`;
  return `M${at(23.5)}L${at(27.4)}`;
}).join("");

export interface MascotProps {
  size?: number;
  mood?: MascotMood;
  title?: string;
}

/** A sun holding a water drop: drought and water supply in one mark. Colours come from the `--mascot-*` tokens. */
export function Mascot({ size = 40, mood = "happy", title }: MascotProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={styles.mascot}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d={RAYS} className={styles.rays} strokeWidth="5" strokeLinecap="round" />
      <circle cx="30" cy="32" r="18.5" className={styles.face} />
      <circle cx="19.2" cy="37" r="3.1" className={styles.cheek} />
      <circle cx="40.8" cy="37" r="3.1" className={styles.cheek} />
      <ellipse cx="24" cy="30" rx="2.6" ry="3.2" className={styles.eye} />
      <ellipse cx="36" cy="30" rx="2.6" ry="3.2" className={styles.eye} />
      {mood === "happy" ? (
        <path d="M24.3 36.9c1.6 3.4 3.4 4.7 5.7 4.7s4.1-1.3 5.7-4.7" className={styles.line} strokeWidth="2.7" strokeLinecap="round" />
      ) : (
        <>
          <path d="M20.6 24.8c1.6-1.5 3.6-2 5.6-1.5M39.4 24.8c-1.6-1.5-3.6-2-5.6-1.5" className={styles.line} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M25 40.6c1.4-2.3 3-3.3 5-3.3s3.6 1 5 3.3" className={styles.line} strokeWidth="2.7" strokeLinecap="round" />
        </>
      )}
      <path d="M50 35.5s-8.5 8.8-8.5 14.6a8.5 8.5 0 0 0 17 0C58.5 44.3 50 35.5 50 35.5Z" className={styles.drop} strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M46.6 50.4c.2 2 1.4 3.4 3.2 3.8" className={styles.shine} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
