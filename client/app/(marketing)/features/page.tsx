import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { FEATURE_AREAS, areaColours } from "@/components/marketing/featureAreas";
import { HP_PAGE } from "@/components/marketing/MarketingHeader";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { headIn } from "@/lib/marketing/reveal";
import { contactHref } from "@/lib/marketing/packages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("marketing.featuresPage");
  return { title: t("metaTitle"), description: t("subtitle"), alternates: { canonical: "/features" } };
}

const FOCUS = "focus-visible:ring-2 focus-visible:ring-hp-brand focus-visible:ring-offset-2 focus-visible:outline-none";

/*
 * Every feature (sncmt.com/features), by the part of the school it serves: the homepage's six areas
 * as clay cards, two across, each with its full list. Each area is an anchor (#attendance, #fees...),
 * so a homepage card's link lands on its own part.
 */
export default async function FeaturesPage() {
  const [t, tf] = await Promise.all([getTranslations("marketing.featuresPage"), getTranslations("marketing.features")]);

  return (
    <div className="hp-sans">
      <section className="hp-hero relative overflow-hidden">
        <RevealOnScroll className={`${HP_PAGE} relative pt-12 pb-12 sm:pt-16 sm:pb-16`}>
          <Link href="/" className={`inline-flex items-center gap-1.5 rounded-md text-[15px] font-semibold text-hp-brand-ink hover:text-hp-brand ${FOCUS}`}>
            <ArrowLeft aria-hidden className="size-4" />
            {t("back")}
          </Link>
          <h1 {...headIn(0, "mt-5 mb-3.5 max-w-[820px] text-[length:clamp(32px,4.4vw,56px)] leading-[1.08] font-extrabold tracking-[-0.035em] text-balance text-hp-deep [:lang(bn)_&]:leading-[1.25] [:lang(bn)_&]:font-bold [:lang(bn)_&]:tracking-normal")}>
            {t("title")}
          </h1>
          <p {...headIn(1, "max-w-[680px] text-lg leading-[1.65] text-hp-quiet sm:text-xl")}>{t("subtitle")}</p>
          <div {...headIn(2, "mt-7 flex flex-wrap gap-3")}>
            <Link
              href={contactHref()}
              className={`inline-flex h-[52px] items-center gap-2 rounded-2xl bg-[var(--hp-t700)] px-6 text-[17px] font-bold text-white shadow-[inset_0_2px_0_rgb(255_255_255/0.2),inset_0_-4px_0_rgb(0_0_0/0.15)] transition-colors hover:bg-[var(--hp-t800)] ${FOCUS}`}
            >
              {t("contact")}
              <ArrowRight aria-hidden className="size-[18px]" />
            </Link>
            <Link
              href="/#pricing"
              className={`inline-flex h-[52px] items-center rounded-2xl border-2 border-[#E3F4F1] bg-white px-6 text-[17px] font-bold text-hp-deep transition-colors hover:border-[var(--hp-t500)] ${FOCUS}`}
            >
              {t("packages")}
            </Link>
          </div>
        </RevealOnScroll>
      </section>

      <section className="bg-[linear-gradient(180deg,#fff,var(--hp-t50))] py-14 sm:py-20">
        <div className={`${HP_PAGE} grid gap-5 md:grid-cols-2`}>
          {FEATURE_AREAS.map((area, i) => (
            <article
              key={area.id}
              id={area.id}
              style={areaColours(area, i)}
              className="scroll-mt-[88px] rounded-[28px] border-2 border-[#E3F4F1] bg-white p-6 shadow-[0_22px_40px_-24px_oklch(0.45_0.08_185/0.45),inset_0_2px_0_#fff,inset_0_-5px_0_oklch(0.6_0.06_185/0.07)] target:border-[color-mix(in_oklch,var(--ink)_40%,#fff)] sm:p-7"
            >
              <div className="flex items-center gap-4">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-[20px] bg-[var(--tint)] text-[var(--ink)] shadow-[inset_0_3px_0_rgb(255_255_255/0.75),inset_0_-5px_0_rgb(0_0_0/0.06)]">
                  <area.Icon aria-hidden className="size-7" strokeWidth={1.9} />
                </span>
                <div>
                  <p className="text-[14.5px] font-bold text-[var(--ink)]">{tf(`groups.${area.id}.title`)}</p>
                  <h2 className="text-[22px] leading-[1.3] font-extrabold tracking-[-0.02em] text-[var(--hp-t900)] [:lang(bn)_&]:font-bold [:lang(bn)_&]:tracking-normal">
                    {tf(`groups.${area.id}.headline`)}
                  </h2>
                </div>
              </div>
              <p className="mt-4 text-base leading-[1.65] text-[oklch(0.42_0.03_190)]">{tf(`groups.${area.id}.body`)}</p>
              <ul className="mt-4 grid gap-2.5 text-base text-[var(--hp-t900)]">
                {area.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 leading-[1.45]">
                    <Check aria-hidden className="mt-0.5 size-[18px] shrink-0 text-[var(--ink)]" strokeWidth={2.6} />
                    {tf(item)}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <p className={`${HP_PAGE} mt-8 text-center text-[15px] text-[oklch(0.45_0.03_190)]`}>{tf("foot")}</p>
      </section>
    </div>
  );
}
