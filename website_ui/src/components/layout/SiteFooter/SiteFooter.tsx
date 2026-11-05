import Link from "next/link";
import { Mascot } from "@/components/brand/Mascot";
import { NAV_ITEMS } from "@/config/navigation";
import { SITE } from "@/config/site";
import styles from "./SiteFooter.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.about}>
        <p className={styles.brand}><Mascot size={26} /> {SITE.name}</p>
        <p>{SITE.description}</p>
      </div>
      <nav aria-label="Liên kết cuối trang">
        {NAV_ITEMS.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
      </nav>
    </footer>
  );
}
