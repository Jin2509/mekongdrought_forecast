import { CREDITS } from "../../content";
import { SectionTitle } from "../SectionTitle";
import styles from "./CreditsSection.module.css";

export function CreditsSection() {
  return (
    <section aria-labelledby="ghi-cong">
      <SectionTitle id="ghi-cong">Nguồn dữ liệu và ghi công</SectionTitle>
      <dl className={styles.list}>
        {CREDITS.map((c) => <div key={c.name}><dt>{c.name}</dt><dd>{c.by}</dd></div>)}
      </dl>
    </section>
  );
}
