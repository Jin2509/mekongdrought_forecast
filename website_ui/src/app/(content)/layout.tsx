import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/SiteFooter";

/** Scrolling content pages get a footer; the full-screen map page sits outside this route group. */
export default function ContentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <SiteFooter />
    </>
  );
}
