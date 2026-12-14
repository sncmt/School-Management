import { BookOpen, GraduationCap, HeartHandshake, Landmark, Lightbulb, Trophy, Users, type LucideIcon } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import type { SchoolSite } from "@/lib/site";
import { cn } from "@/lib/utils";
import { aboutDisplay } from "./aboutFont";
import styles from "./AboutSection.module.css";
import { AboutStage } from "./AboutStage";
import { AboutMore } from "./AboutText";
import { CountUp } from "./CountUp";
import { siteScrollMargin } from "./siteStyles";

// the three cards are the same for every school
const VALUES: { key: "academic" | "moral" | "creative"; icon: LucideIcon }[] = [
  { key: "academic", icon: BookOpen },
  { key: "moral", icon: HeartHandshake },
  { key: "creative", icon: Lightbulb },
];

// each part arrives in turn once the book has opened
const delay = (seconds: number) => ({ "--d": `${seconds}s` }) as CSSProperties;

/*
 * The homepage's about section: a rail of figures, then the headline, the start of the school's
 * words, three values and "Discover our school" (the whole story in a window), then two photos
 * (the school's about picture and one from its gallery). Colours are the school's accent.
 */
export async function AboutSection({ school, name }: { school: SchoolSite; name: string }) {
  const [t, stat, format] = await Promise.all([getTranslations("schoolHome.about"), getTranslations("schoolHome.stats"), getFormatter()]);
  const { about, stats } = school;

  const paragraphs = about.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const message = about.principalMessage.trim();
  const title = about.principalTitle.trim() || t("principalTitle");
  const principalName = about.principalName.trim();

  const figures: { icon: LucideIcon; value: string; label: string }[] = [
    ...(stats.students > 0 ? [{ icon: GraduationCap, value: format.number(stats.students), label: stat("students") }] : []),
    ...(stats.teachers > 0 ? [{ icon: Users, value: format.number(stats.teachers), label: stat("teachers") }] : []),
    { icon: Trophy, value: stat("qualityValue"), label: stat("quality") },
    { icon: Landmark, value: stat("commitmentValue"), label: stat("commitment") },
  ];

  const [big, small] = [about.image, ...school.gallery.map((photo) => photo.image)].filter((src): src is string => !!src);

  return (
       <section id="about" aria-labelledby="about-title" className={cn(siteScrollMargin, styles.section)}>
      <AboutStage cover={name}>
        <div className={cn(styles.canvas, !big && styles.noPhotos)}>
          <dl className={styles.rail}>
            {figures.map(({ icon: Icon, value, label }) => (
              <div key={label}>
                <Icon aria-hidden strokeWidth={1.6} />
                <dt>{label}</dt>
                <dd>
                  <CountUp text={value} />
                </dd>
              </div>
            ))}
          </dl>

          <div className={styles.copy}>
              <h2 id="about-title" className={styles.headline} style={aboutDisplay}>
              {[t("headline1"), t("headline2")].map((line, i) => (
                <span key={i} className={styles.line}>
                  <span style={delay(2.15 + i * 0.1)}>{line}</span>{" "}
                </span>
              ))}
            </h2>
            <p className={styles.lead}>{paragraphs[0] ?? t("lead", { name })}</p>
            <ul className={styles.values}>
              {VALUES.map(({ key, icon: Icon }, i) => (
                <li key={key} style={delay(2.55 + i * 0.15)}>
                  <Icon aria-hidden strokeWidth={1.5} />
                  <h3>{t(`values.${key}.title`)}</h3>
                  <p>{t(`values.${key}.text`)}</p>
                </li>
              ))}
            </ul>
            {(paragraphs.length > 0 || message) && (
              <div className={styles.more}>
                <AboutMore
                  className={styles.discover}
                  label={t("discover")}
                  title={t("title")}
                  paragraphs={paragraphs}
                  principal={
                    message
                      ? { heading: t("principalHeading", { title }), message, name: principalName, title, photo: about.principalPhoto }
                      : null
                  }
                />
              </div>
            )}
          </div>

          {big && (
            <div className={styles.photos}>
              <i aria-hidden className={styles.discTop} />
              <i aria-hidden className={styles.discBottom} />
              <figure className={styles.big}>
                {/* eslint-disable-next-line @next/next/no-img-element -- signed or public storage links */}
                <img src={big} alt="" loading="lazy" decoding="async" />
              </figure>
              {small && (
                <figure className={styles.small}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- signed or public storage links */}
                  <img src={small} alt="" loading="lazy" decoding="async" />
                </figure>
              )}
            </div>
          )}
        </div>
      </AboutStage>
    </section>
  );
}