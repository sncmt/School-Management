import { School } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import type { CSSProperties } from "react";
import { authRoutes, publicSchoolRoutes, sessionFlagCookie } from "@/lib/auth/routes";
import { pickName } from "@/lib/i18n/names";
import { siteChapters, type SchoolSite } from "@/lib/site";
import { heroSerif } from "./heroFont";
import { SiteLanguageMenu } from "./SiteLanguageMenu";
import { SiteNav, type SiteLink } from "./SiteNav";
import { siteContainer, siteFocus } from "./siteStyles";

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
  const openYear = school.admission.openYear.trim();

  const chapters = siteChapters(school);
  const link = (id: (typeof chapters)[number]): SiteLink => ({
    href: `${publicSchoolRoutes.home}#${id}`,
    label: t(`nav.${id}`),
    section: id,
  });
  // the menu: Home, then the homepage's parts in page order; the teachers sit under About
  const links: SiteLink[] = [
    { href: publicSchoolRoutes.home, label: t("nav.home"), section: "top" },
    ...chapters
      .filter((id) => id !== "teachers" || !chapters.includes("about"))
      .map((id) =>
        id === "about" && chapters.includes("teachers")
          ? { ...link(id), children: [link("about"), link("teachers")] }
          : link(id),
      ),
  ];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className={`${siteContainer} flex h-[66px] items-center gap-4 xl:grid xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]`}>
        <Link href={publicSchoolRoutes.home} style={drop(0)} className={`site-drop flex min-w-0 items-center gap-2.5 rounded-sm ${siteFocus}`}>
          <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-brand-ink">
            {school.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- school logos can be on any host
              <img src={school.logo} alt="" className="size-full object-contain" />
            ) : (
              <School className="size-6" />
            )}
          </span>
          <span style={heroSerif} className="line-clamp-2 text-base leading-tight font-bold text-brand-ink" title={name}>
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
        <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-4 xl:ml-0 xl:justify-self-end">
          <div className="site-drop" style={drop(2)}>
            <SiteLanguageMenu />
          </div>
          {openYear && (
            <Link
              href={publicSchoolRoutes.apply}
              style={drop(3)}
              className={`site-drop hidden rounded-full bg-brand-ink px-[18px] py-2 text-[12.5px] font-semibold whitespace-nowrap text-white transition hover:opacity-90 sm:inline-block ${siteFocus}`}
            >
              {t("hero.admissionOpen", { year: openYear })}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
