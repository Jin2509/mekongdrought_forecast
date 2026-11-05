import type { IconName } from "@/components/ui/Icon";

export const NAV_ITEMS: { href: string; label: string; icon: IconName; keepsMonth: boolean }[] = [
  { href: "/", label: "Bản đồ", icon: "map", keepsMonth: true },
  { href: "/khuyen-nghi/", label: "Khuyến nghị", icon: "sprout", keepsMonth: true },
  { href: "/mo-hinh/", label: "Mô hình", icon: "chart", keepsMonth: false },
  { href: "/cong-dong/", label: "Cộng đồng", icon: "people", keepsMonth: false },
];
