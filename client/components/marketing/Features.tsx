import { ArrowRight, LayoutGrid } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { headIn } from "@/lib/marketing/reveal";
import { cn } from "@/lib/utils";
import { FeatureCard } from "./FeatureCard";
import cards from "./FeatureCard.module.css";
import s from "./Features.module.css";
import { HOME_AREAS } from "./featureAreas";
import { HP_PAGE } from "./MarketingHeader";
import { RevealOnScroll } from "./RevealOnScroll";

/*
 * The features on the homepage: the six areas marked `home` in featureAreas, as centred cards three
 * across, and under them the one call to action: every feature, on its own page.
 */
export async function Features() {
  const t = await getTranslations("marketing.features");

  return (
    <section id="features" aria-labelledby="features-title" className={cn("hp-sans", s.section)}>
      <div className={HP_PAGE}>
        <RevealOnScroll className={s.head}>
          <h2 id="features-title" {...headIn(0)}>
            {t("title")}
          </h2>
          <p {...headIn(1)}>{t("subtitle")}</p>
        </RevealOnScroll>

        <RevealOnScroll className={cards.grid}>
          {HOME_AREAS.map((area, i) => (
            <FeatureCard key={area.id} area={area} index={i} />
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
