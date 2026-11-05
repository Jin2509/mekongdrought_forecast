import { ICON_PATHS, type IconName } from "./icons";

export type { IconName };

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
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
      className={className}
      style={{ flex: "none", display: "block" }}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
