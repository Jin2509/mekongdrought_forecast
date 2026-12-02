import { NavLinks } from "@/components/layout/NavLinks";
import { COMMON_LABELS } from "@/locales/vi";
import styles from "./MainNav.module.css";

export function MainNav() {
  return (
    <nav className={styles.nav} aria-label={COMMON_LABELS.mainMenu}>
      <NavLinks linkClassName={styles.link} iconSize={18} />
    </nav>
  );
}
