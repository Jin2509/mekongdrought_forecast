/** Icons available to navigation items; each must exist in the shared icon set. */
export type NavIcon = "map" | "sprout" | "chart";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  /** Carry the selected issue month over when following this link. */
  keepsMonth: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Bản đồ", icon: "map", keepsMonth: true },
  { href: "/advice/", label: "Khuyến nghị", icon: "sprout", keepsMonth: true },
  { href: "/report/", label: "Số liệu", icon: "chart", keepsMonth: false },
];
