import type { ReactNode } from "react";
import styles from "./Card.module.css";

export interface CardProps {
  title?: string;
  sub?: ReactNode;
  source?: ReactNode;
  children: ReactNode;
}

/** Frame for one chart or content block: title, explanatory line, content, and a source note at the bottom. */
export function Card({ title, sub, source, children }: CardProps) {
  return (
    <section className={styles.card}>
      {title && (
        <header className={styles.head}>
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </header>
      )}
      {children}
      {source && <p className={styles.source}>{source}</p>}
    </section>
  );
}
