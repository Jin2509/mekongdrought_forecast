import { Mascot } from "@/components/brand/Mascot";
import { SITE } from "@/config/site";
import styles from "./Logo.module.css";

export interface LogoMarkProps {
  size?: number;
}

/** The logo symbol. The mascot appears only here, never elsewhere in the interface. */
export function LogoMark({ size = 42 }: LogoMarkProps) {
  return <Mascot size={size} title={SITE.name} />;
}

export function Logo() {
  return (
    <span className={styles.logo}>
      <LogoMark size={36} />
      <span className={styles.text}>
        <span className={styles.word}>
          Meko<b>Drought</b>
        </span>
        <span className={styles.tag}>{SITE.shortTagline}</span>
      </span>
    </span>
  );
}
