import { ICON_PATHS, type IconName } from "./icons";
import styles from "./Icon.module.css";

export type { IconName };

export interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

/** Decorative stroke icon; always hidden from assistive technology, so the parent must carry the accessible name. */
export function Icon({ name, size = 18, className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={[styles.icon, className].filter(Boolean).join(" ")}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
