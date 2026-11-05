import { Icon } from "@/components/ui/Icon";
import { DATA_STATUS } from "../../content";
import { SectionTitle } from "../SectionTitle";
import styles from "./StatusSection.module.css";

export function StatusSection() {
  return (
    <section id="trang-thai" aria-labelledby="trang-thai-h" className={styles.section}>
      <SectionTitle id="trang-thai-h">Phần nào đã thật, phần nào còn là mẫu</SectionTitle>
      <p className={styles.lead}>Xin đừng dùng các phần dữ liệu mẫu để quyết định sản xuất.</p>
      <ul className={styles.list}>
        {DATA_STATUS.map((s) => (
          <li key={s.name}>
            <span className={styles.pill} data-state={s.state}>
              <Icon name={s.state === "real" ? "check" : "alert"} size={14} />
              {s.state === "real" ? "Thật" : "Mẫu"}
            </span>
            <div><b>{s.name}</b><small>{s.note}</small></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
