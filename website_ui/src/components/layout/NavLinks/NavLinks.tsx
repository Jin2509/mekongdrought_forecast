"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/ui/Icon";
import { NAV_ITEMS } from "@/config/navigation";

export interface NavLinksProps {
  linkClassName: string;
  iconSize: number;
}

function Links({ linkClassName, iconSize, month }: NavLinksProps & { month?: string | null }) {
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

function LinksWithMonth(props: NavLinksProps) {
  const month = useSearchParams().get("month");
  return <Links {...props} month={month} />;
}

/** Main navigation links; the selected issue month is carried between the map and the advice page. */
export function NavLinks(props: NavLinksProps) {
  return (
    <Suspense fallback={<Links {...props} />}>
      <LinksWithMonth {...props} />
    </Suspense>
  );
}
