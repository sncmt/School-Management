import { Globe, Mail, MapPin, Phone, School, type LucideIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import type { CSSProperties, ReactNode } from "react";
import { authRoutes, publicSchoolRoutes, sessionFlagCookie } from "@/lib/auth/routes";
import { pickName } from "@/lib/i18n/names";
import { localPhone } from "@/lib/marketing/company";
import { siteChapters, SOCIAL_KEYS, type SchoolSite } from "@/lib/site";
import { cn } from "@/lib/utils";
import { FooterStage } from "./FooterStage";
import styles from "./SiteFooter.module.css";
import { SOCIAL_GLYPHS } from "./SocialGlyphs";
import { reveal, siteScrollMargin, splitName } from "./siteStyles";

/*
 * The homepage's footer, as in the mockup, and the place the menu's "Contact" goes to: a line
 * drawing of the school's skyline (it draws itself when the footer comes into view), then four
 * columns (two on a tablet, stacked on a phone):
 *   - the school: its round logo, its name over two lines and its line (its footer line, or the
 *     default one) in italic;
 *   - quick links: the homepage's parts, then the login (or the dashboard, once logged in), in
 *     two columns;
 *   - contact us: phone, email, address (opening Google Maps) and website, each after an icon;
 *   - follow us: the school's pages elsewhere as round marks, only those it filled in.
 * Under them a wave into a band in the school's accent with the copyright line and "Back to top".
 */
export async function SiteFooter({ school }: { school: SchoolSite }) {
  const [t, tNav, tHome, locale, jar] = await Promise.all([
    getTranslations("schoolHome.footer"),
    getTranslations("schoolHome.nav"),
    getTranslations("schoolHome"),
    getLocale(),
    cookies(),
  ]);
  const name = pickName(school, locale);
  const [first, second] = splitName(name);
  const loggedIn = jar.has(sessionFlagCookie.SCHOOL);
  const links = [
    // the homepage's parts, from any page of the site (the application form too); not this one
    ...siteChapters(school)
      .filter((id) => id !== "contact")
      .map((id) => ({ href: `${publicSchoolRoutes.home}#${id}`, label: tNav(id) })),
    loggedIn ? { href: authRoutes.SCHOOL.home, label: tHome("dashboard") } : { href: authRoutes.SCHOOL.login, label: tHome("logIn") },
  ];
  const social = SOCIAL_KEYS.filter((key) => school.about[key]);
  const mapHref = school.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(school.address.replace(/\s*\n\s*/g, ", "))}`
    : null;

  return (
    <footer id="contact" aria-label={t("contact")} className={cn(siteScrollMargin, styles.foot)}>
      <FooterStage>
        <svg className={styles.sky} viewBox="0 -14 1440 86" preserveAspectRatio="xMidYMax meet" aria-hidden>
          <path
            pathLength={1}
            d="M0 70H470V46H505V70H520V34L560 16L600 34V70H612V40H668V18L720 2L772 18V40H828V70H840V34L880 16L920 34V70H935V46H970V70H1440"
          />
          <path pathLength={1} d="M720 2V-12h22v8h-22M706 70V52q14-16 28 0v18M630 52h22M788 52h22M542 50h36M862 50h36" />
          <circle cx="720" cy="30" r="7" />
        </svg>

        <div className={cn(styles.grid, social.length === 0 && styles.noSocial)}>
          {/* the school */}
          <div {...reveal(0)} className={styles.brand}>
            <div className={styles.name}>
              <span className={styles.logo}>
                {school.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- school logos can be on any host
                  <img src={school.logo} alt="" />
                ) : (
                  <School aria-hidden />
                )}
              </span>
              <span>
                {first}
                {second && (
                  <>
                    <br />
                    {second}
                  </>
                )}
              </span>
            </div>
            <p>{school.about.footerNote || t("about")}</p>
          </div>

          {/* quick links, two columns filled down */}
          <nav {...reveal(1)} aria-label={t("links")} className={styles.links}>
            <h2>{t("links")}</h2>
            <ul style={{ gridTemplateRows: `repeat(${Math.ceil(links.length / 2)}, auto)` } as CSSProperties}>
              {links.map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          {/* contact us */}
          <div {...reveal(2)} className={styles.contact}>
            <h2>{t("contact")}</h2>
            {school.phone || school.publicEmail || school.address || school.website ? (
              <ul>
                {school.phone && (
                  <Contact icon={Phone}>
                    <a href={`tel:${school.phone}`}>{localPhone(school.phone)}</a>
                  </Contact>
                )}
                {school.publicEmail && (
                  <Contact icon={Mail}>
                    <a href={`mailto:${school.publicEmail}`}>{school.publicEmail}</a>
                  </Contact>
                )}
                {school.address && mapHref && (
                  <Contact icon={MapPin}>
                    <a href={mapHref} target="_blank" rel="noreferrer">
                      {school.address}
                    </a>
                  </Contact>
                )}
                {school.website && (
                  <Contact icon={Globe}>
                    <a href={school.website} target="_blank" rel="noreferrer">
                      {school.website.replace(/^https?:\/\//, "")}
                    </a>
                  </Contact>
                )}
              </ul>
            ) : (
              <p>{tHome("contact.none")}</p>
            )}
          </div>

          {/* follow us */}
          {social.length > 0 && (
            <div {...reveal(3)} className={styles.social}>
              <h2>{t("follow")}</h2>
              <ul>
                {social.map((key) => {
                  const Glyph = SOCIAL_GLYPHS[key];
                  return (
                    <li key={key}>
                      <a href={school.about[key]} target="_blank" rel="noopener noreferrer" aria-label={t(key)}>
                        <Glyph />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* a wave into the band in the accent, with the copyright line and the way back up */}
        <div className={styles.base}>
          <svg viewBox="0 0 1440 40" preserveAspectRatio="none" aria-hidden>
            <path fill="var(--brand-ink)" d="M0 40V26C420 26 1000 34 1440 4V40Z" />
            <path fill="none" stroke="var(--color-site-gold, #f9a90c)" strokeWidth="4" vectorEffect="non-scaling-stroke" d="M0 26C420 26 1000 34 1440 4" />
          </svg>
          <div>
            <span>{t("rights", { year: new Date().getFullYear(), name })}</span>
            <a href="#">{t("top")} ↑</a>
          </div>
        </div>
      </FooterStage>
    </footer>
  );
}

// one contact: an icon in the accent, then the words
function Contact({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li>
      <Icon aria-hidden strokeWidth={1.8} />
      <span className="min-w-0">{children}</span>
    </li>
  );
}
