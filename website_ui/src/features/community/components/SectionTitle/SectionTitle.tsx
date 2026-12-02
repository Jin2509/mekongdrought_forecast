import styles from "./SectionTitle.module.css";

export interface SectionTitleProps {
  id: string;
  children: string;
}

export function SectionTitle({ id, children }: SectionTitleProps) {
  return <h2 id={id} className={styles.title}>{children}</h2>;
}
