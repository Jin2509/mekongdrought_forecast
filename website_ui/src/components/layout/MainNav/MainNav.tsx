import { NavLinks } from "@/components/layout/NavLinks";
import styles from "./MainNav.module.css";

export function MainNav() {
  return (
    <nav className={styles.nav} aria-label="Menu chính">
      <NavLinks linkClassName={styles.link} iconSize={18} />
    </nav>
  );
}
