import type { Metadata } from "next";
import type { ReactNode } from "react";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingHeader } from "@/components/marketing/MarketingHeader";
import { SITE_URL } from "@/lib/marketing/seo";

// the pages' canonical links are made against https://sncmt.com, whatever host serves them (lib/marketing/seo.ts)
export const metadata: Metadata = { metadataBase: new URL(SITE_URL) };

// Public marketing site, set in Inter (app/layout.tsx; .hp-sans). Schools log in on their own
// subdomain; the footer's "Log in" asks for that address and goes there.
export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-home flex min-h-screen flex-1 flex-col bg-background">
      <MarketingHeader />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
