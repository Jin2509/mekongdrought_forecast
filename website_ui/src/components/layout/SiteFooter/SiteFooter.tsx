import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { NAV_ITEMS } from "@/config/navigation";
import { SITE } from "@/config/site";
import { COMMON_LABELS } from "@/locales/vi";
import styles from "./SiteFooter.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.about}>
        <p className={styles.brand}><LogoMark size={26} /> {SITE.name}</p>
        <p>{SITE.description}</p>
      </div>
      <nav aria-label={COMMON_LABELS.footerLinks}>
        {NAV_ITEMS.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
      </nav>
    </footer>
  );
}
