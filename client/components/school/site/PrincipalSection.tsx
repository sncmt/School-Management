import { getTranslations } from "next-intl/server";
import { Fragment, type CSSProperties } from "react";
import type { SchoolSite } from "@/lib/site";
import { cn } from "@/lib/utils";
import styles from "./PrincipalSection.module.css";
import { PrincipalReadMore } from "./PrincipalReadMore";
import { PrincipalStage } from "./PrincipalStage";
import { siteScrollMargin } from "./siteStyles";

// the section shows only the start of a long message (the rest is one click away)
const EXCERPT_WORDS = 40;

/*
 * The homepage's principal section: a gold-ringed photograph on a dealt stack of sheets, and the
 * principal's message as a quote beside it, under "Together for a brighter tomorrow". Everything
 * comes from Settings → About section (message, name, title, photo); with no message there is
 * no section, with no photo the words stand alone. Colours are the school's accent and the
 * homepage's gold.
 */
export async function PrincipalSection({ school, name }: { school: SchoolSite; name: string }) {
  const [t, tAbout] = await Promise.all([getTranslations("schoolHome.principal"), getTranslations("schoolHome.about")]);
  const { about } = school;

  const message = about.principalMessage.trim();
  const title = about.principalTitle.trim() || tAbout("principalTitle");
  const principalName = about.principalName.trim();
  // without a name the title stands in its place, and the line under it is the school's name
  const who = principalName || title;
  const role = principalName ? t("role", { title, school: name }) : name;

  const firstParagraph = message.split(/\n\s*\n/)[0].replace(/\s+/g, " ").trim();
  const allWords = firstParagraph.split(" ");
  const cut = allWords.length > EXCERPT_WORDS;
  const words = cut ? allWords.slice(0, EXCERPT_WORDS) : allWords;
  if (cut) words[words.length - 1] = `${words[words.length - 1].replace(/[,;:.!?।—-]+$/, "")}…`;
  const isLong = cut || message.split(/\n\s*\n/).filter(Boolean).length > 1;

  const photo = about.principalPhoto;
  const heading = tAbout("principalHeading", { title });

  return (
    <section
      id="principal"
      aria-labelledby="principal-title"
      className={cn(siteScrollMargin, styles.section)}
      style={{ "--words": words.length } as CSSProperties}
    >
      <i aria-hidden className={styles.disc} />
      <PrincipalStage>
        <div className={cn(styles.canvas, !photo && styles.noPhoto)}>
          {photo && (
            <svg className={styles.leaf} viewBox="0 0 72 100" aria-hidden fill="none" strokeWidth="1.6" strokeLinecap="round">
              <path
                pathLength="1"
                d="M70 98C52 80 34 52 6 6M6 6C2 24 8 36 22 36C24 22 18 12 6 6M22 36C2 34 0 48 2 52C14 60 30 56 34 50M34 50C14 58 14 72 18 76C30 86 46 78 48 68M48 68C52 52 46 42 36 34C30 44 30 52 34 50"
              />
            </svg>
          )}

          <div className={styles.text}>
            <p className={styles.pill}>{t("pill")}</p>
            <h2 id="principal-title" className={styles.headline}>
              {[t("headline1"), t("headline2")].map((line, i) => (
                <span key={i} className={styles.line}>
                  <span style={{ "--d": `${0.3 + i * 0.15}s` } as CSSProperties}>{line}</span>{" "}
                </span>
              ))}
            </h2>

            <div className={styles.open} aria-hidden>
              <b>“</b>
              <u />
            </div>
            <blockquote className={styles.quote}>
              {words.map((word, i) => (
                <Fragment key={i}>
                  <span className={styles.w} style={{ "--i": i } as CSSProperties}>
                    {word}
                  </span>{" "}
                </Fragment>
              ))}
              <b className={styles.close} aria-hidden>
                ”
              </b>
            </blockquote>

            {isLong && (
              <div className={styles.moreRow}>
                <PrincipalReadMore className={styles.more} label={t("readMore")} heading={heading} message={message} name={who} title={title} />
              </div>
            )}

            <span aria-hidden className={styles.dash} />
            <p className={styles.name}>{who}</p>
            <p className={styles.role}>{role}</p>
            <p className={styles.tag}>
              {t("tag1")}
              <i aria-hidden>▪</i>
              {t("tag2")}
            </p>
          </div>

          {photo && (
            <div className={styles.stack} data-lean>
              <span className={cn(styles.sheet, styles.gold)} />
              <span className={cn(styles.sheet, styles.deep)} />
              <svg className={styles.frame} viewBox="0 0 578 614" aria-hidden>
                <rect x="30" y="30" width="517" height="553" rx="24" pathLength="1" fill="none" strokeWidth="2" />
              </svg>
              <figure className={styles.photo}>
                {/* eslint-disable-next-line @next/next/no-img-element -- signed or public storage links */}
                <img src={photo} alt={t("photoAlt", { name: who, title })} loading="lazy" decoding="async" />
              </figure>
            </div>
          )}
        </div>
      </PrincipalStage>
    </section>
  );
}
