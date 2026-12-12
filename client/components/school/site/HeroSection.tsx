import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Fragment, type CSSProperties } from "react";
import { publicSchoolRoutes } from "@/lib/auth/routes";
import { hasAbout, type SchoolSite } from "@/lib/site";
import { cn } from "@/lib/utils";
import { HeroBackdrop } from "./HeroBackdrop";
import { heroSerif } from "./heroFont";

// the hero's words rise in turn as the page opens (hp-rise in globals.css; none with less motion)
const step = (d: number) => ({ "--d": d + 2 }) as CSSProperties;

const button =
  "inline-flex min-h-12 items-center justify-center rounded-full border px-8 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:hover:translate-y-0";

/*
 * The top of the homepage: a tall dark band in the school's accent with its video (or the
 * animation) behind, and in the middle its short line in a pill, its name, its tagline and two
 * buttons: "Admission open 2027" (only once the school has set the year) and "Explore our school".
 */
export async function HeroSection({ school, name }: { school: SchoolSite; name: string }) {
  const t = await getTranslations("schoolHome.hero");
  // a dot, bullet, middle dot or bar between spaces separates the line's parts, so "St. Mary" stays whole
  const heroLine = school.about.heroLine
    .trim()
    .split(/\s+[.•·|]\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const openYear = school.admission.openYear.trim();
  const explore = hasAbout(school.about) ? "#about" : "#notices";

  return (
    <section className="relative isolate flex min-h-[max(480px,min(78svh,750px))] items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_45%,var(--brand-ink)_0%,color-mix(in_oklab,var(--brand-ink)_60%,black)_75%,color-mix(in_oklab,var(--brand-ink)_35%,black)_100%)] text-center text-white">
            <HeroBackdrop videoUrl={school.about.heroVideoUrl} labels={{ pause: t("pause"), play: t("play"), soundOn: t("soundOn"), soundOff: t("soundOff") }} />

      <div className="relative mx-auto max-w-3xl px-6 py-16">
        {heroLine.length > 0 && (
          <p
            style={step(0)}
            className="hp-rise mb-5 inline-block rounded-full border border-white/20 bg-white/10 px-5 py-1.5 text-[11px] font-bold tracking-[0.2em] text-amber-400 uppercase backdrop-blur-sm sm:text-[12px] [html[lang=bn]_&]:text-[16px] [html[lang=bn]_&]:tracking-normal"
          >
            {heroLine.map((part, i) => (
              <Fragment key={i}>
                {i > 0 && (
                  <span aria-hidden className="mx-2.5">
                    •
                  </span>
                )}
                {part}
              </Fragment>
            ))}
          </p>
        )}

        <h1
          style={{ ...step(1), ...heroSerif }}
          className="hp-rise text-[clamp(38px,5.8vw,64px)] leading-[1.12] font-bold text-balance drop-shadow-[0_8px_24px_rgb(0_0_0/0.4)] [&:lang(bn)]:leading-[1.3]"
        >
          {name}
        </h1>

        <p style={step(2)} className="hp-rise mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-white/90 sm:text-lg [&:lang(bn)]:text-xl">
          {school.about.tagline || t("tagline")}
        </p>

        <div style={step(3)} className="hp-rise mt-8 flex flex-wrap items-center justify-center gap-3.5">
          {openYear && (
            <Link href={publicSchoolRoutes.apply} className={cn(button, "border-white/25 bg-brand-ink shadow-[0_10px_25px_rgb(0_0_0/0.3)] hover:brightness-125")}>
              {t("admissionOpen", { year: openYear })}
            </Link>
          )}
          <a href={explore} className={cn(button, "border-white/45 bg-white/10 backdrop-blur-sm hover:bg-white hover:text-brand-ink")}>
            {t("explore")}
          </a>
        </div>
      </div>
    </section>
  );
}
