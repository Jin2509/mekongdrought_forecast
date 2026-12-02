import { NavLinks } from "@/components/layout/NavLinks";
import { COMMON_LABELS } from "@/locales/vi";
import styles from "./MobileTabs.module.css";

export function MobileTabs() {
  return (
    <nav className={styles.tabs} aria-label={COMMON_LABELS.mobileMenu}>
      <NavLinks linkClassName={styles.link} iconSize={22} />
    </nav>
  );
}
