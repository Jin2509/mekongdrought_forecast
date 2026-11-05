import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/SiteFooter";

/** Các trang nội dung có cuộn và chân trang; trang bản đồ thì chiếm trọn màn hình nên nằm ngoài nhóm này. */
export default function ContentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <SiteFooter />
    </>
  );
}
