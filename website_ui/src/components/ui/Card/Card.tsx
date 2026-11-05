import type { ReactNode } from "react";
import styles from "./Card.module.css";

export function Card({ title, sub, children }: { title?: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.card}>
      {title && (
        <header className={styles.head}>
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </header>
      )}
      {children}
    </section>
  );
}
