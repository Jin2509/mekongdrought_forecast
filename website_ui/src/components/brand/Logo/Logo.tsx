import { Mascot } from "@/components/brand/Mascot";
import styles from "./Logo.module.css";

export function Logo() {
  return (
    <span className={styles.logo}>
      <Mascot size={42} />
      <span className={styles.text}>
        <span className={styles.word}>
          Meko<b>Drought</b>
        </span>
        <span className={styles.tag}>Hạn &amp; mặn ĐBSCL</span>
      </span>
    </span>
  );
}
