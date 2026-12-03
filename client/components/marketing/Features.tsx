import { ArrowRight, ArrowUpRight, LayoutGrid } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { CSSProperties } from "react";
import { headIn } from "@/lib/marketing/reveal";
import { cn } from "@/lib/utils";
import s from "./Features.module.css";
import { FEATURE_AREAS, areaColours } from "./featureAreas";
import { HP_PAGE } from "./MarketingHeader";
import { RevealOnScroll } from "./RevealOnScroll";


/*
 * The features on the homepage: six clay cards, one per part of the school, each with its icon, a
 * headline that says what it does, one line, its chips (three or more) and a link to its part of the features
 * page (the whole card is that link). Under them, the one call to action: every feature, on its
 * own page. The cards pop in as they come into view (RevealOnScroll); hover and focus are in the CSS.
 */
export async function Features() {
  const t = await getTranslations("marketing.features");

  // an area's chips, however many it has (the typed keys stop at single messages, so the group is read raw)
  const chipsOf = (id: string) => t.raw(`groups.${id}.chips` as Parameters<typeof t.raw>[0]) as Record<string, string>;

  return (
    <section id="features" aria-labelledby="features-title" className={cn("hp-sans", s.section)}>
      <div className={HP_PAGE}>
        <RevealOnScroll className={s.head}>
          <h2 id="features-title" {...headIn(0)}>
            {t("title")}
          </h2>
          <p {...headIn(1)}>{t("subtitle")}</p>
        </RevealOnScroll>

        <RevealOnScroll className={s.grid}>
          {FEATURE_AREAS.map((area, i) => (
            <article key={area.id} data-reveal className={s.card} style={areaColours(area, i)}>
              <div className={s.face}>
                <span className={s.go} aria-hidden>
                  <ArrowUpRight strokeWidth={2.2} />
                </span>
                <span className={s.blob} aria-hidden>
                  <area.Icon strokeWidth={1.9} />
                </span>
                <p className={s.area}>{t(`groups.${area.id}.title`)}</p>
                <h3>{t(`groups.${area.id}.headline`)}</h3>
                <p className={s.body}>{t(`groups.${area.id}.card`)}</p>
                <ul className={s.chips}>
                  {Object.entries(chipsOf(area.id)).map(([chip, text], k) => (
                    <li key={chip} style={{ "--k": k } as CSSProperties}>
                      {text}
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/features#${area.id}`}
                  className={s.more}
                  aria-label={t("detailsAbout", { area: t(`groups.${area.id}.title`) })}
                >
                  {t("details")}
                  <ArrowRight aria-hidden strokeWidth={2.2} />
                </Link>
              </div>
            </article>
          ))}
        </RevealOnScroll>

        <div className={s.foot}>
          <Link href="/features" className={s.all}>
            <LayoutGrid aria-hidden strokeWidth={2} />
            {t("all")}
            <ArrowRight aria-hidden strokeWidth={2} />
          </Link>
          <p>{t("foot")}</p>
        </div>
      </div>
    </section>
  );
}
