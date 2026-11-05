import { NavLinks } from "@/components/layout/NavLinks";
import styles from "./MobileTabs.module.css";

export function MobileTabs() {
  return (
    <nav className={styles.tabs} aria-label="Menu chính trên điện thoại">
      <NavLinks linkClassName={styles.link} iconSize={22} />
    </nav>
  );
}
