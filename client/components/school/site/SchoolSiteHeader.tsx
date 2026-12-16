import "./siteText.css";
import { School } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import type { CSSProperties } from "react";
import { authRoutes, publicSchoolRoutes, sessionFlagCookie } from "@/lib/auth/routes";
import { pickName } from "@/lib/i18n/names";
import { siteChapters, type SchoolSite, type SiteChapter } from "@/lib/site";
import { SiteLanguageMenu } from "./SiteLanguageMenu";
import { SiteNav, type SiteLink } from "./SiteNav";
import { siteFocus } from "./siteStyles";

/*
 * The header of the school's public homepage: one 66px white bar that stays at the top, with the
 * school's logo and name, the menu (Home, the homepage's parts, the way in), the language and the
 * admission button. Phone, email and address are in the footer.
 */
// the step a part of the header drops in at as the page opens (70ms each)
const drop = (d: number) => ({ "--d": d }) as CSSProperties;

export async function SchoolSiteHeader({ school, onHome = true }: { school: SchoolSite; onHome?: boolean }) {
  const [t, locale, jar] = await Promise.all([getTranslations("schoolHome"), getLocale(), cookies()]);
  const name = pickName(school, locale);
  const loggedIn = jar.has(sessionFlagCookie.SCHOOL);

  const chapters = siteChapters(school);
  const link = (id: (typeof chapters)[number]): SiteLink => ({
    href: `${publicSchoolRoutes.home}#${id}`,
    label: t(`nav.${id}`),
    section: id,
  });
  // the menu: Home, then the homepage's parts in page order; the principal's message and the
  // teachers sit under About (a principal's message always comes with an About chapter)
  const underAbout: SiteChapter[] = chapters.filter((id) => id === "principal" || id === "teachers");
  const links: SiteLink[] = [
    { href: publicSchoolRoutes.home, label: t("nav.home"), section: "top" },
    ...chapters
      .filter((id) => !underAbout.includes(id) || !chapters.includes("about"))
      .map((id) => (id === "about" && underAbout.length > 0 ? { ...link(id), children: [link("about"), ...underAbout.map(link)] } : link(id))),
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
            <div className="mx-auto flex h-[66px] w-full max-w-[1180px] items-center gap-4 px-6">
        <Link href={publicSchoolRoutes.home} style={drop(0)} className={`site-drop flex min-w-0 items-center gap-2.5 rounded-sm ${siteFocus}`}>
          <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-brand-ink">
            {school.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- school logos can be on any host
              <img src={school.logo} alt="" className="size-full object-contain" />
            ) : (
              <School className="size-6" />
            )}
          </span>
          <span className="line-clamp-2 text-[length:var(--st-brand)] leading-tight font-bold text-brand-ink" title={name}>
            {name}
          </span>
        </Link>

        <SiteNav
          links={links}
          account={{
            href: loggedIn ? authRoutes.SCHOOL.home : authRoutes.SCHOOL.login,
            label: loggedIn ? t("dashboard") : t("logIn"),
          }}
          labels={{ menu: t("nav.menu"), close: t("nav.closeMenu"), nav: t("nav.label") }}
          onHome={onHome}
        />
        {/* <div className="site-drop ml-auto shrink-0 xl:ml-0" style={drop(2)}>
          <SiteLanguageMenu />
        </div> */}
      </div>
    </header>
  );
}
