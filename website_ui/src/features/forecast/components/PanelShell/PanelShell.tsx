import type { ReactNode } from "react";
import styles from "./PanelShell.module.css";

/** Khung cột thông tin bên cạnh bản đồ. */
export function PanelShell({ children }: { children: ReactNode }) {
  return <aside className={styles.panel}>{children}</aside>;
}
