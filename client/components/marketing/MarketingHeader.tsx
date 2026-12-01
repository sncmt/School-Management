import { getTranslations } from "next-intl/server";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import logo from "@/assets/sncmt-logo.png";
import { cn } from "@/lib/utils";
import s from "./MarketingHeader.module.css";
import { MarketingNav } from "./MarketingNav";
import { StickyHeader } from "./StickyHeader";

// the homepage's width: 1240px of content with a 24px gutter (16px on a phone)
export const HP_PAGE = "mx-auto w-full max-w-[1288px] px-4 sm:px-6";

/*
 * The marketing site's header: the logo and SNCMT, then the sections and pages, the language and
 * "Get started" (MarketingNav), in a bar that lifts into a floating island once the page scrolls
 * (StickyHeader). An institution already with us logs in from the footer. Its look and motion: MarketingHeader.module.css.
 */
export async function MarketingHeader() {
  const t = await getTranslations("marketing");

  return (
    <StickyHeader>
      <div className={s.bar}>
        <Link href="/" className={s.brand}>
          <Image src={logo} alt="" width={53} height={48} priority className={s.logo} />
          <span className={cn(s.name, s.ent)} style={{ "--e": 0 } as CSSProperties}>
            {t("brand")}
          </span>
        </Link>
        <MarketingNav />
      </div>
    </StickyHeader>
  );
}
