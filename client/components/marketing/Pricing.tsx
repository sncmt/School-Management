"use client";

//import { ArrowRight, ArrowUpRight, Building2, Check, Rocket, School, Sparkles, Sprout, type LucideIcon } from "lucide-react";
import { ArrowRight, ArrowUpRight, Building2, Calculator, Check, ClipboardCheck, CreditCard, Fingerprint, Globe, Headset, Mail, Rocket, School, Sparkles, Sprout, Star, type LucideIcon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { withSign } from "@/lib/i18n/currency";
import { CUSTOM_PACKAGE, INCLUDED_FEATURES, contactHref, priceOf, yearlySaving, type Billing, type PublicPackage } from "@/lib/marketing/packages";
import { headIn } from "@/lib/marketing/reveal";
import { cn } from "@/lib/utils";
import { HP_PAGE } from "./MarketingHeader";
import s from "./Pricing.module.css";
import { RevealOnScroll } from "./RevealOnScroll";

const BILLINGS: Billing[] = ["MONTHLY", "YEARLY"];

// each plan's look, by its place in the list: icon, soft colour (tint) and ink. Custom is amber.
const LOOKS: { Icon: LucideIcon; tint: string; ink: string }[] = [
  { Icon: Sprout, tint: "#D9F7EC", ink: "#0E8A63" },
  { Icon: School, tint: "#D5F5F1", ink: "#0F766E" },
  { Icon: Rocket, tint: "#DDEEFF", ink: "#2563EB" },
  { Icon: Building2, tint: "#ECE6FF", ink: "#7C3AED" },
];
const CUSTOM_LOOK = { Icon: Sparkles, tint: "#FFF0CC", ink: "#B7791F" };

const colours = (look: { tint: string; ink: string }, i: number) => ({ "--tint": look.tint, "--ink": look.ink, "--i": i }) as CSSProperties;

/*
 * The packages, on the pale teal band: a heading with a monthly / yearly switch, then a clay card
 * for each of the platform admin's packages (the middle of three or more is the most popular one)
 * and one for Custom, a one-time build on the institution's own domain whose price is agreed with
 * it. Each card's button opens the contact page with its package already chosen. Under them, what
 * every package includes. Without packages (the server can't be reached) it asks visitors to get in
 * touch and still offers Custom. Styles and motion: Pricing.module.css.
 */

// the same list in every package card
const PACK_FEATURES = [
  { key: "all", Icon: Star },
  { key: "attendance", Icon: Fingerprint },
  { key: "accounting", Icon: Calculator },
  { key: "exams", Icon: ClipboardCheck },
  { key: "fees", Icon: CreditCard },
  { key: "website", Icon: Globe },
  { key: "email", Icon: Mail },
  { key: "support", Icon: Headset },
] as const;

function PackFeatures() {
  const t = useTranslations("marketing.pricing.packFeatures");
  return (
    <ul className={s.points}>
      {PACK_FEATURES.map(({ key, Icon }) => (
        <li key={key}>
          <Icon aria-hidden strokeWidth={2} />
          {t(key)}
        </li>
      ))}
    </ul>
  );
}

export function Pricing({ packages }: { packages: PublicPackage[] }) {
  const t = useTranslations("marketing.pricing");
  const format = useFormatter();
  const locale = useLocale();
  const [billing, setBilling] = useState<Billing>("MONTHLY");
  const maxSaving = Math.max(0, ...packages.map(yearlySaving));
  const popular = packages.length >= 3 ? Math.floor(packages.length / 2) : -1;
  const cols = Math.min(4, packages.length + 1);

  return (
    <section id="pricing" aria-labelledby="pricing-title" className={cn("hp-sans", s.section)}>
      <div className={HP_PAGE}>
        <RevealOnScroll className={s.head}>
          <h2 id="pricing-title" {...headIn(0)}>
            {t("title")}
          </h2>
          <p {...headIn(1)}>{t("subtitle")}</p>
          {packages.length > 0 && (
            <>
              <div role="group" aria-label={t("billing")} data-billing={billing} {...headIn(2, s.switch)}>
                {BILLINGS.map((option) => (
                  <button key={option} type="button" aria-pressed={billing === option} onClick={() => setBilling(option)}>
                    {t(option === "MONTHLY" ? "monthly" : "yearly")}
                  </button>
                ))}
              </div>
              {maxSaving > 0 && <p {...headIn(3, s.saving)}>{t("saveUpTo", { amount: withSign(locale, format.number(maxSaving)) })}</p>}
            </>
          )}
        </RevealOnScroll>

        {packages.length === 0 && (
          <p className={s.unavailable}>{t.rich("unavailable", { link: (chunks) => <Link href={contactHref()}>{chunks}</Link> })}</p>
        )}

        <RevealOnScroll className={cn(s.grid, packages.length === 0 && s.lone)} style={{ "--cols": cols } as CSSProperties}>
          {packages.map((pkg, i) => {
            const look = LOOKS[i % LOOKS.length];
            const saving = billing === "YEARLY" ? yearlySaving(pkg) : 0;
            return (
              <article
                key={pkg.code}
                data-reveal
                className={cn(s.card, i === popular && s.popular)}
                style={colours(look, i)}
              >
                <div className={s.face}>
                  {i === popular && <span className={s.ribbon}>{t("popular")}</span>}
                  <span className={s.go} aria-hidden>
                    <ArrowUpRight strokeWidth={2.2} />
                  </span>
                  <span className={s.blob} aria-hidden>
                    <look.Icon strokeWidth={1.9} />
                  </span>
                  <h3>{pkg.name}</h3>
                  <p className={s.who}>{pkg.maxStudents === null ? t("unlimited") : t("upTo", { count: format.number(pkg.maxStudents) })}</p>
                  {/* the key changes with the billing, so the new price rolls in */}
                  <p className={s.price} key={billing}>
                    <span className={cn(s.amount, s.rolled)}>{withSign(locale, format.number(priceOf(pkg, billing)))}</span>
                    <span className={cn(s.per, s.rolled)}>{t(billing === "MONTHLY" ? "perMonth" : "perYear")}</span>
                  </p>
                  <p className={s.when}>
                    {billing === "MONTHLY" ? (
                      t("billedMonthly")
                    ) : saving > 0 ? (
                      <span className={s.whenStrong}>{t("save", { amount: withSign(locale, format.number(saving)) })}</span>
                    ) : (
                      t("billedYearly")
                    )}
                  </p>
                  <PackFeatures />
                  <Link href={contactHref(pkg.code, billing)} className={s.btn}>
                    {t("choose", { name: pkg.name })}
                    <ArrowRight aria-hidden strokeWidth={2.2} />
                  </Link>
                </div>
              </article>
            );
          })}
          <CustomCard index={packages.length} />
        </RevealOnScroll>

        {/* <RevealOnScroll>
          <div data-reveal className={s.inc}>
            <h3>{t("includedTitle")}</h3>
            <ul className={s.included}>
              {INCLUDED_FEATURES.map((feature, k) => (
                <li key={feature} style={{ "--k": k } as CSSProperties}>
                  <Check aria-hidden strokeWidth={2.6} />
                  {t(`features.${feature}`)}
                </li>
              ))}
            </ul>
            <p className={s.note}>{t("note")}</p>
          </div>
        </RevealOnScroll> */}
      </div>
    </section>
  );
}

// Custom: no set price, it is agreed with each institution
function CustomCard({ index }: { index: number }) {
  const t = useTranslations("marketing.pricing.custom");

  return (
    <article data-reveal className={cn(s.card, s.custom)} style={colours(CUSTOM_LOOK, index)}>
      <div className={s.face}>
        <span className={cn(s.ribbon, s.ribbonGold)}>{t("flag")}</span>
        <span className={s.go} aria-hidden>
          <ArrowUpRight strokeWidth={2.2} />
        </span>
        <span className={s.blob} aria-hidden>
          <CUSTOM_LOOK.Icon strokeWidth={1.9} />
        </span>
        <h3>{t("name")}</h3>
        <p className={s.who}>{t("tagline")}</p>
        <p className={cn(s.price, s.words)}>
          <span className={s.amount}>{t("price")}</span>
        </p>
        <p className={s.when}>{t("priceNote")}</p>
        <PackFeatures />
        <Link href={contactHref(CUSTOM_PACKAGE.code)} className={s.btn}>
          {t("cta")}
          <ArrowRight aria-hidden strokeWidth={2.2} />
        </Link>
      </div>
    </article>
  );
}
