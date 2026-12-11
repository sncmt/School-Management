import {
  ArrowRight,
  ChevronDown,
  Gift,
  Globe,
  School,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { CSSProperties } from "react";
import { contactHref } from "@/lib/marketing/packages";
import { HeroSlider } from "./HeroSlider";
import { HP_PAGE } from "./MarketingHeader";
import { ScrollDepth } from "./ScrollDepth";

const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-hp-brand focus-visible:ring-offset-2 focus-visible:outline-none";

// the entrance order: each step rises a little after the one before (globals.css, .hp-rise)
const step = (d: number) => ({ "--d": d }) as CSSProperties;

// the two facts, each with its own mark
const FACTS: ["fact1" | "fact2", LucideIcon][] = [
  ["fact1", Globe],
  ["fact2", Gift],
];

/*
 * The top of the homepage, on white: who it is for, the promise in
 * two lines, what is inside, the two ways on and two plain facts, beside a slider of SNCMT at work
 * (HeroSlider: the dashboard, teachers, guardians, results, the website). From 1024px it fills the
 * window under the header (68px and its 1px line) and never runs below it: the headline is sized by
 * its column's width and the window's height (two lines, each sized to fit its column), and the
 * slider by the height left. It opens with one sequence (the words rise in turn, the gold line draws,
 * then the slider), and the slider drifts a little as the page scrolls (ScrollDepth). A ⌄ on a tall
 * window leads on to the features. With less motion all of it is simply there.
 */
export async function Hero() {
  const t = await getTranslations("marketing.hero");

  return (
    <section
      aria-labelledby="hero-title"
      className="hp-sans hp-hero relative overflow-hidden"
    >
      <ScrollDepth />
      <div
        className={`${HP_PAGE} relative grid grid-cols-[minmax(0,1fr)] gap-10 pt-12 pb-14 lg:h-[calc(100svh-69px)] lg:min-h-[520px] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)] lg:grid-rows-[minmax(0,1fr)] lg:items-center lg:gap-12 lg:py-[clamp(16px,5vh,64px)]`}
      >
        {/* the words: a size container, so the headline is sized by this column */}
        <div className="@container lg:-translate-y-6">
          {/* who it is for: a white card with a teal school mark, so it reads before the headline */}
          {/* who it is for: a white card with a teal school mark, so it reads before the headline */}
          {/* who it is for: a one-line pill with a gold dot */}
          <p
            style={step(0)}
            className="hp-rise inline-flex max-w-full items-center gap-2.5 rounded-full border border-hp-foam bg-white py-2 pr-5 pl-4 shadow-[0_8px_20px_-14px_rgb(11_53_50/0.5)]"
          >
            <span aria-hidden className="relative flex size-2.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-mk-gold opacity-70 motion-reduce:animate-none" />
              <span className="relative inline-flex size-2.5 rounded-full bg-mk-gold" />
            </span>
            <span className="min-w-0 text-[15px] leading-[1.4] font-semibold text-hp-deep sm:text-[16px]">
              {t("for")}
            </span>
          </p>

          <h1
            id="hero-title"
            className="relative z-0 my-[clamp(20px,4vh,36px)] text-[length:clamp(30px,min(9.2cqi,8vh),68px)] leading-[1.06] tracking-[-0.035em] text-balance text-hp-deep [:lang(bn)_&]:text-[length:clamp(26px,min(8.4cqi,8.4vh),66px)] [:lang(bn)_&]:leading-[1.18] [:lang(bn)_&]:font-bold [:lang(bn)_&]:tracking-normal  max-sm:text-[length:clamp(28px,8.2cqi,30px)] max-sm:[:lang(bn)_&]:text-[length:clamp(26px,7.2cqi,28px)]"
          >
            <span
              style={step(1)}
              className="hp-rise inline-block whitespace-nowrap"
            >
              {t("titleLine1")}
            </span>
            <br />
            <span
              style={step(2)}
              className="hp-rise inline-block whitespace-nowrap"
            >
              {t.rich("titleLine2", {
                // the promise in teal, on a gold underline that draws once the line is in
                em: (chunks) => (
                  <em className="hp-draw relative whitespace-nowrap text-hp-brand not-italic after:absolute after:inset-x-0 after:bottom-[0.04em] after:-z-10 after:h-[0.12em] after:rounded after:bg-mk-gold after:opacity-85">
                    {chunks}
                  </em>
                ),
              })}
            </span>
          </h1>

          <p
            style={step(3)}
            className="hp-rise mb-[clamp(26px,5vh,44px)] max-w-[600px] text-lg font-light leading-[1.55] lg:text-[length:clamp(18px,2.9vh,18px)] [:lang(bn)_&]:lg:text-[length:clamp(12px,2.8vh,16px)]"
          >
            {t("lead")}
          </p>

          <ul
            style={step(5)}
            className="hp-rise mb-[clamp(24px,5vh,44px)] flex flex-wrap gap-x-5 gap-y-2.5 text-[16.5px] text-hp-ink"
          >
            {FACTS.map(([key, Icon]) => (
              <li key={key} className="flex items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] border border-hp-hair bg-white text-hp-brand shadow-[0_6px_14px_-10px_oklch(0.3_0.08_200/0.4)]">
                  <Icon aria-hidden className="size-[17px]" strokeWidth={1.9} />
                </span>
                {t(key)}
              </li>
            ))}
          </ul>

          <div
            style={step(4)}
            className="hp-rise mb-[clamp(16px,3.8vh,32px)] flex flex-wrap gap-3"
          >
            <Link
              href={contactHref()}
              className={`inline-flex h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-hp-brand px-7 text-[18px] whitespace-nowrap text-white transition-colors hover:bg-hp-brand-ink sm:flex-none ${FOCUS}`}
            >
              {t("primary")}
              <ArrowRight className="size-[18px]" strokeWidth={2} />
            </Link>
            <a
              href="#pricing"
              className={`inline-flex h-[52px] flex-1 items-center justify-center rounded-xl border border-hp-hair bg-white px-7 text-[18px] whitespace-nowrap text-hp-ink transition-colors hover:border-[oklch(0.82_0.02_200)] sm:flex-none ${FOCUS}`}
            >
              {t("secondary")}
            </a>
          </div>
        </div>

        <HeroSlider />
      </div>

      {/* on to the features: only on a tall window, fading as the page scrolls */}
      <a
        href="#features"
        className={`hp-next absolute bottom-[18px] left-1/2 z-[4] size-11 -translate-x-1/2 place-items-center rounded-full border border-hp-hair bg-white text-hp-brand-ink shadow-[0_10px_22px_-14px_oklch(0.3_0.08_200/0.5)] transition-colors hover:border-hp-brand hover:text-hp-brand ${FOCUS}`}
      >
        <span className="sr-only">{t("next")}</span>
        <ChevronDown aria-hidden className="size-5" strokeWidth={2} />
      </a>
    </section>
  );
}
