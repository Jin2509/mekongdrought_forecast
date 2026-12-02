import type { ReactNode } from "react";
import styles from "./Field.module.css";

export interface FieldProps {
  label: string;
  id?: string;
  className?: string;
  children: ReactNode;
}

/** Small label above a control. */
export function Field({ label, id, className, children }: FieldProps) {
  return (
    <div className={[styles.field, className].filter(Boolean).join(" ")}>
      <span className={styles.label} id={id}>{label}</span>
      {children}
    </div>
  );
}
