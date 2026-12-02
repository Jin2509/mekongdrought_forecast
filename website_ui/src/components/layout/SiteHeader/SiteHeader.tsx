import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { MainNav } from "@/components/layout/MainNav";
import { ShareButton } from "@/components/ui/ShareButton";
import { SITE } from "@/config/site";
import { COMMON_LABELS } from "@/locales/vi";
import styles from "./SiteHeader.module.css";

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.brand} aria-label={`${SITE.name}, ${COMMON_LABELS.homeLink}`}>
        <Logo />
      </Link>
      <MainNav />
      <div className={styles.actions}>
        <ShareButton isCompact />
      </div>
    </header>
  );
}
