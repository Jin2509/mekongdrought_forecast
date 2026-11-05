"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/ui/Icon";
import { NAV_ITEMS } from "@/config/navigation";

interface Props {
  linkClassName: string;
  iconSize: number;
}

function Links({ linkClassName, iconSize, month }: Props & { month?: string | null }) {
  const pathname = usePathname();
  const current = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return NAV_ITEMS.map((item) => (
    <Link
      key={item.href}
      href={month && item.keepsMonth ? `${item.href}?month=${month}` : item.href}
      aria-current={current === item.href ? "page" : undefined}
      className={linkClassName}
    >
      <Icon name={item.icon} size={iconSize} />
      <span>{item.label}</span>
    </Link>
  ));
}

function LinksWithMonth(props: Props) {
  const month = useSearchParams().get("month");
  return <Links {...props} month={month} />;
}

/** Các liên kết menu, giữ tháng phát hành khi đi giữa Bản đồ và Khuyến nghị. */
export function NavLinks(props: Props) {
  return (
    <Suspense fallback={<Links {...props} />}>
      <LinksWithMonth {...props} />
    </Suspense>
  );
}
