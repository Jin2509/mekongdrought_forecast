import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { MobileTabs } from "@/components/layout/MobileTabs";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SITE } from "@/config/site";
import "@/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} · ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: SITE.name,
    title: `${SITE.name} · ${SITE.tagline}`,
    description: SITE.description,
  },
};

export const viewport: Viewport = { themeColor: SITE.themeColor, width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <div className="shell">
          <SiteHeader />
          <main>{children}</main>
          <MobileTabs />
        </div>
      </body>
    </html>
  );
}
