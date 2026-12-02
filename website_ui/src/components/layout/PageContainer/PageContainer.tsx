import type { ReactNode } from "react";
import styles from "./PageContainer.module.css";

export interface PageContainerProps {
  children: ReactNode;
}

/** Centred, width-limited column for scrolling content pages. */
export function PageContainer({ children }: PageContainerProps) {
  return <div className={styles.page}>{children}</div>;
}
