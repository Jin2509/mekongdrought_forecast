import type { ReactNode } from "react";
import type { ReportSectionCopy } from "../../content";
import styles from "./ReportSection.module.css";

export interface ReportSectionProps {
  copy: ReportSectionCopy;
  children: ReactNode;
}

/** Numbered page section with an anchor id, a heading and a one-paragraph lead, followed by its cards. */
export function ReportSection({ copy, children }: ReportSectionProps) {
  return (
    <section className={styles.section} aria-labelledby={`${copy.id}-title`} id={copy.id}>
      <header className={styles.head}>
        <h2 id={`${copy.id}-title`}>{copy.title}</h2>
        <p>{copy.lead}</p>
      </header>
      <div className={styles.stack}>{children}</div>
    </section>
  );
}
