import { DATA_STATE_LABELS, DATA_STATUS } from "../../content";
import { SectionTitle } from "../SectionTitle";
import styles from "./StatusSection.module.css";

export function StatusSection() {
  return (
    <section id="data-status" aria-labelledby="data-status-title" className={styles.section}>
      <SectionTitle id="data-status-title">Phần nào đã thật, phần nào còn là mẫu</SectionTitle>
      <p className={styles.lead}>Xin đừng dùng các phần dữ liệu mẫu để quyết định sản xuất.</p>
      <ul className={styles.list}>
        {DATA_STATUS.map((s) => (
          <li key={s.name}>
            <span className={styles.pill} data-state={s.state}>
              {DATA_STATE_LABELS[s.state]}
            </span>
            <div><b>{s.name}</b><small>{s.note}</small></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
