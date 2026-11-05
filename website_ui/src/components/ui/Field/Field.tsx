import type { ReactNode } from "react";
import styles from "./Field.module.css";

/** Nhãn nhỏ phía trên một control. */
export function Field({ label, id, className, children }: { label: string; id?: string; className?: string; children: ReactNode }) {
  return (
    <div className={[styles.field, className].filter(Boolean).join(" ")}>
      <span className={styles.label} id={id}>{label}</span>
      {children}
    </div>
  );
}
