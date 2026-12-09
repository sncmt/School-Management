"use client";

import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  Languages,
  LayoutDashboard,
  MessageSquareText,
  Pause,
  Play,
  Smartphone,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import s from "./HeroSlider.module.css";

// the slides, in order (marketing.hero.slider.*): each on its own soft colour (tint) with its ink
const SLIDES = [
  { key: "dashboard", Icon: LayoutDashboard, tint: "#D5F5F1", ink: "#0F766E" },
  { key: "teachers", Icon: Users, tint: "#DDEEFF", ink: "#2563EB" },
  { key: "guardians", Icon: Smartphone, tint: "#FFF0CC", ink: "#B7791F" },
  { key: "results", Icon: Award, tint: "#ECE6FF", ink: "#7C3AED" },
  { key: "website", Icon: Globe, tint: "#D9F7EC", ink: "#0E8A63" },
] as const satisfies readonly { key: string; Icon: LucideIcon; tint: string; ink: string }[];

// how long a slide shows before the next one comes in
const DURATION = 6500;
// a slide is drawn at this size and scaled to the card
const DRAWN_WIDTH = 600;
// how far a slide travels as it comes in (the one leaving goes a little less the other way)
const SHIFT = 40;
const EASE_IN = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_OUT = "cubic-bezier(0.4, 0, 0.2, 1)";

// the order a slide's pieces come in once it shows (HeroSlider.module.css, .in)
const k = (n: number) => ({ "--k": n }) as CSSProperties;

/*
 * The hero's right side: a card that shows SNCMT at work, one slide per person or part (the
 * dashboard, teachers, guardians, results, the institution's website). Each slide is a picture
 * drawn at 600×440, scaled to the card, under a label and a one-line title.
 *
 * It moves on by itself every 6.5s; the tab of the slide showing fills as it goes. It holds while
 * the pointer is over it, while anything in it has focus, while it is off screen and while the
 * browser tab is hidden, and the pause button stops it. The tabs (arrow keys between them), back
 * and next, and a swipe on a touch screen change slides. A slide crossfades in from the side it
 * comes from while the card's colour blends to its own, then its pieces come in one after another.
 * With less motion it starts paused and the slides simply swap. Styles: HeroSlider.module.css.
 */
export function HeroSlider() {
  const t = useTranslations("marketing.hero.slider");
  const id = useId();
  const [cur, setCur] = useState(0);
  const [stopped, setStopped] = useState(false);

  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const slides = useRef<(HTMLDivElement | null)[]>([]);
  const fills = useRef<(HTMLSpanElement | null)[]>([]);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // the clock and what holds it, kept out of React so a frame never renders
  const at = useRef(0);
  const dir = useRef(1);
  const shown = useRef(0);
  const elapsed = useRef(0);
  const still = useRef(false);
  const stoppedRef = useRef(false);
  const held = useRef({ hover: false, focus: false, hidden: false, away: false });

  const go = useCallback((n: number, way: number) => {
    const next = (n + SLIDES.length) % SLIDES.length;
    if (next === at.current) return;
    dir.current = way;
    at.current = next;
    elapsed.current = 0;
    setCur(next);
  }, []);

  // the slide coming in and the one leaving, as animations over the CSS end states
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = cur;
    if (from === cur || still.current) return;
    const way = dir.current;
    // the one leaving clears quickly; the new one starts a beat later, so the two barely overlap
    slides.current[from]?.animate(
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: `translateX(${-way * SHIFT * 0.5}px) scale(0.985)` },
      ],
      { duration: 450, easing: EASE_OUT },
    );
    slides.current[cur]?.animate(
      [
        { opacity: 0, transform: `translateX(${way * SHIFT}px) scale(0.985)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: 1000, delay: 160, easing: EASE_IN, fill: "backwards" },
    );
  }, [cur]);

  // draw the slides at the card's size
  useLayoutEffect(() => {
    const box = view.current;
    const drawn = canvas.current;
    if (!box || !drawn) return;
    const fit = () => {
      drawn.style.transform = `scale(${(box.clientWidth / DRAWN_WIDTH).toFixed(4)})`;
      drawn.dataset.fit = "";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // the clock: one frame at a time it moves on (unless something holds it) and fills the tab
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      still.current = true;
      stoppedRef.current = true;
      setStopped(true);
    }
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      const h = held.current;
      if (!stoppedRef.current && !h.hover && !h.focus && !h.hidden && !h.away) {
        elapsed.current += dt;
        if (elapsed.current >= DURATION) go(at.current + 1, 1);
      }
      const fill = fills.current[at.current];
      if (fill) fill.style.transform = `scaleX(${Math.min(1, elapsed.current / DURATION).toFixed(4)})`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onVisibility = () => (held.current.hidden = document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    const observer = new IntersectionObserver(([entry]) => (held.current.away = !entry.isIntersecting), { threshold: 0.3 });
    if (view.current) observer.observe(view.current);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      observer.disconnect();
    };
  }, [go]);

  const toggle = () => {
    stoppedRef.current = !stoppedRef.current;
    setStopped(stoppedRef.current);
  };

  // the tabs: arrow keys, Home and End move between them (and show that slide)
  const onTabKey = (e: React.KeyboardEvent) => {
    const to = { ArrowRight: at.current + 1, ArrowLeft: at.current - 1, Home: 0, End: SLIDES.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const n = (to + SLIDES.length) % SLIDES.length;
    go(n, n > at.current ? 1 : -1);
    tabs.current[n]?.focus();
  };

  // a swipe on a touch screen
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    touch.current = e.pointerType === "mouse" ? null : { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - start.y)) go(at.current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  };

  return (
    <div className={s.col}>
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={t("label")}
        className={s.slider}
        onPointerEnter={(e) => e.pointerType === "mouse" && (held.current.hover = true)}
        onPointerLeave={() => (held.current.hover = false)}
        onFocus={() => (held.current.focus = true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) held.current.focus = false;
        }}
      >
        <div
          ref={view}
          className={s.view}
          style={{ backgroundColor: SLIDES[cur].tint }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (touch.current = null)}
        >
          <div ref={canvas} className={s.canvas} aria-live={stopped ? "polite" : "off"}>
            {SLIDES.map((slide, i) => (
              <div
                key={slide.key}
                ref={(el) => {
                  slides.current[i] = el;
                }}
                id={`${id}-s${i}`}
                role="tabpanel"
                aria-roledescription="slide"
                aria-label={t("slide", { n: i + 1, total: SLIDES.length })}
                inert={i !== cur}
                className={cn(s.slide, i === cur && s.on)}
                style={{ "--tint": slide.tint, "--ink": slide.ink } as CSSProperties}
              >
                <div className={s.cap}>
                  <span className={cn(s.role, s.in)} style={k(0)}>
                    <slide.Icon aria-hidden strokeWidth={2} />
                    {t(`${slide.key}.role`)}
                  </span>
                  <p className={cn(s.title, s.in)} style={k(1)}>
                    {t(`${slide.key}.title`)}
                  </p>
                </div>
                <div aria-hidden="true">{PICTURES[slide.key]()}</div>
              </div>
            ))}
          </div>
        </div>

        {/* a tab per slide (its line fills while it shows), pause, back and next */}
        <div className={s.ctrl}>
          {/* <div role="tablist" aria-label={t("label")} className={s.tabs} onKeyDown={onTabKey}>
            {SLIDES.map((slide, i) => (
              <button
                key={slide.key}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                aria-selected={i === cur}
                aria-controls={`${id}-s${i}`}
                tabIndex={i === cur ? 0 : -1}
                className={s.tab}
                onClick={() => go(i, i > at.current ? 1 : -1)}
              >
                <span className="sr-only">{t(`${slide.key}.tab`)}</span>
                <span
                  ref={(el) => {
                    fills.current[i] = el;
                  }}
                  className={s.fill}
                  style={i === cur ? undefined : { transform: `scaleX(${i < cur ? 1 : 0})` }}
                  aria-hidden
                />
              </button>
            ))}
          </div> */}
         
          <button type="button" className={cn(s.round, s.step)} onClick={() => go(at.current - 1, -1)} aria-label={t("prev")}>
            <ChevronLeft aria-hidden strokeWidth={2} />
          </button>
           <button type="button" className={s.round} onClick={toggle} aria-label={stopped ? t("play") : t("pause")}>
            {stopped ? <Play aria-hidden strokeWidth={2} /> : <Pause aria-hidden strokeWidth={2} />}
          </button>
          <button type="button" className={cn(s.round, s.step)} onClick={() => go(at.current + 1, 1)} aria-label={t("next")}>
            <ChevronRight aria-hidden strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ the pictures, one per slide

// a note floating over a slide's corner
function Note({ icon, tint, ink, title, sub, style }: { icon: ReactNode; tint: string; ink: string; title: string; sub: string; style: CSSProperties }) {
  return (
    <div className={cn(s.note, s.in)} style={style}>
      <span className={s.noteIcon} style={{ background: tint, color: ink }}>
        {icon}
      </span>
      <span>
        <b>{title}</b>
        <small>{sub}</small>
      </span>
    </div>
  );
}

// a browser window's top, with the institution's address
function Chrome() {
  const t = useTranslations("marketing.hero.slider");
  return (
    <div className={s.chrome}>
      <i />
      <i />
      <i />
      <span data-ascii-digits>{t("address")}</span>
    </div>
  );
}

const WEEK = [78, 88, 84, 91, 86, 93];

function Dashboard() {
  const t = useTranslations("marketing.hero.slider.dashboard");
  const menu = ["dashboard", "students", "attendance", "exams", "fees", "sms"] as const;
  return (
    <>
      <div className={cn(s.win, s.dash, s.in)} style={k(2)}>
        <Chrome />
        <div className={s.dashApp}>
          <div className={s.dashSide}>
            <p>{t("school")}</p>
            {menu.map((key, i) => (
              <span key={key} className={cn(i === 0 && s.on)}>
                {t(`menu.${key}`)}
              </span>
            ))}
          </div>
          <div className={s.dashMain}>
            <div className={s.banner}>
              <small>{t("date")}</small>
              <b>{t("greeting")}</b>
            </div>
            <div className={s.kpis}>
              {(
                [
                  ["students", "var(--hp-brand)", 62],
                  ["present", "var(--hp-ok)", 93],
                  ["collected", "var(--mk-gold)", 74],
                ] as const
              ).map(([key, color, value]) => (
                <div key={key} className={s.kpi}>
                  <small>{t(key)}</small>
                  <b>{t(`${key}Value`)}</b>
                  <i style={{ background: `linear-gradient(90deg, ${color} ${value}%, var(--hp-canvas) 0)` }} />
                </div>
              ))}
            </div>
            <div className={s.chart}>
              <small>{t("week")}</small>
              <div className={s.bars}>
                {WEEK.map((h, i) => (
                  <i key={i} style={{ height: `${h}%`, "--n": i } as CSSProperties} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <Note
        icon={<Check strokeWidth={2.4} />}
        tint="var(--hp-ok-wash)"
        ink="var(--hp-ok)"
        title={t("noteTitle")}
        sub={t("noteSub")}
        style={{ ...k(4), right: 18, bottom: 20 }}
      />
    </>
  );
}

const ROLL = [
  ["s1", true],
  ["s2", true],
  ["s3", false],
  ["s4", true],
] as const;
const MARKS = [
  ["s1", "88"],
  ["s2", "92"],
  ["s3", "7"],
] as const;

function Teachers() {
  const t = useTranslations("marketing.hero.slider.teachers");
  return (
    <>
      <div className={cn(s.phone, s.in)} style={{ ...k(2), left: 44, top: 96 }}>
        <div className={s.screen}>
          <div className={s.screenTop}>
            <small>{t("rollTitle")}</small>
            <b>{t("class")}</b>
          </div>
          <div className={s.screenBody}>
            {ROLL.map(([key, here], i) => (
              <div key={key} className={s.roll}>
                <em>{i + 1}</em>
                <span>{t(`names.${key}`)}</span>
                <b className={cn(!here && s.absent)}>{here ? "P" : "A"}</b>
              </div>
            ))}
            <span className={s.send}>{t("submit")}</span>
          </div>
        </div>
      </div>
      <div className={cn(s.win, s.marks, s.in)} style={k(3)}>
        <p className={s.marksTitle}>{t("marksTitle")}</p>
        <small>{t("marksSub")}</small>
        {MARKS.map(([key, mark], i) => (
          <div key={key} className={s.markRow}>
            <em>{i + 1}</em>
            <span>{t(`names.${key}`)}</span>
            <b className={cn(i === MARKS.length - 1 && s.typing)}>{mark}</b>
          </div>
        ))}
      </div>
      <Note
        icon={<MessageSquareText strokeWidth={2} />}
        tint="#DDEEFF"
        ink="#2563EB"
        title={t("noteTitle")}
        sub={t("noteSub")}
        style={{ ...k(4), right: 22, bottom: 30 }}
      />
    </>
  );
}

function Guardians() {
  const t = useTranslations("marketing.hero.slider.guardians");
  return (
    <>
      {/* a little smaller than the teacher's phone (its screen is taller), so it clears the title and keeps room under it */}
      <div className={cn(s.phone, s.in)} style={{ ...k(2), left: 202, top: 102, scale: 0.9, transformOrigin: "50% 0" }}>
        <div className={s.screen}>
          <div className={s.screenTop}>
            <small>{t("app")}</small>
            <b>{t("child")}</b>
          </div>
          <div className={s.screenBody}>
            <div className={cn(s.tile, s.tileOk)}>
              <small>{t("today")}</small>
              <b>{t("present")}</b>
            </div>
            <div className={s.tile}>
              <small>{t("result")}</small>
              <span className={s.gpa}>
                <b>{t("gpa")}</b>
                <span>A</span>
              </span>
            </div>
            <div className={s.tile}>
              <small>{t("fee")}</small>
              <b>{t("due")}</b>
              <span className={s.pay}>{t("pay")}</span>
            </div>
          </div>
        </div>
      </div>
      <Note
        icon={<MessageSquareText strokeWidth={2} />}
        tint="#FFF0CC"
        ink="#B7791F"
        title={t("sms")}
        sub={t("smsText")}
        style={{ ...k(3), left: 22, top: 164 }}
      />
      <Note
        icon={<Check strokeWidth={2.4} />}
        tint="var(--hp-ok-wash)"
        ink="var(--hp-ok)"
        title={t("receipt")}
        sub={t("receiptSub")}
        style={{ ...k(4), right: 22, bottom: 56 }}
      />
    </>
  );
}

const SHEET = [
  ["bangla", 86, "A+", "5.00"],
  ["english", 82, "A+", "5.00"],
  ["math", 95, "A+", "5.00"],
  ["physics", 81, "A+", "5.00"],
  ["higherMath", 74, "A", "4.00"],
] as const;

function Results() {
  const t = useTranslations("marketing.hero.slider.results");
  return (
    <>
      <div className={cn(s.win, s.sheet, s.in)} style={k(2)}>
        <div className={s.sheetHead}>
          <div>
            <b>{t("student")}</b>
            <small>{t("exam")}</small>
          </div>
          <span className={s.stamp}>{t("published")}</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>{t("subject")}</th>
              <th>{t("marks")}</th>
              <th>{t("grade")}</th>
              <th>GP</th>
            </tr>
          </thead>
          <tbody>
            {SHEET.map(([key, marks, grade, gp]) => (
              <tr key={key}>
                <td>{t(`subjects.${key}`)}</td>
                <td>{marks}</td>
                <td className={s.grade}>{grade}</td>
                <td>{gp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={cn(s.win, s.gpaCard, s.in)} style={k(3)}>
        <small>GPA</small>
        <b>5.00</b>
        <span>{t("rank")}</span>
      </div>
      <Note
        icon={<Smartphone strokeWidth={2} />}
        tint="#ECE6FF"
        ink="#7C3AED"
        title={t("noteTitle")}
        sub={t("noteSub")}
        style={{ ...k(4), right: 22, bottom: 34 }}
      />
    </>
  );
}

function Website() {
  const t = useTranslations("marketing.hero.slider.website");
  const menu = ["about", "notices", "results", "contact"] as const;
  return (
    <>
      <div className={cn(s.win, s.site, s.in)} style={k(2)}>
        <Chrome />
        <div className={s.siteNav}>
          <b>
            <i />
            {t("school")}
          </b>
          {menu.map((key) => (
            <span key={key}>{t(`menu.${key}`)}</span>
          ))}
        </div>
        <div className={s.siteHero}>
          <small>{t("badge")}</small>
          <b>{t("heroTitle")}</b>
          <p>{t("heroSub")}</p>
        </div>
        <div className={s.siteCols}>
          <div className={s.siteBox}>
            <p className={s.siteBoxTitle}>{t("notices")}</p>
            <p>
              <em>{t("n1Date")}</em>
              {t("n1")}
            </p>
            <p>
              <em>{t("n2Date")}</em>
              {t("n2")}
            </p>
          </div>
          <div className={s.siteBox}>
            <p className={s.siteBoxTitle}>{t("check")}</p>
            <p>{t("checkSub")}</p>
          </div>
        </div>
      </div>
      <Note
        icon={<Languages strokeWidth={2} />}
        tint="#D9F7EC"
        ink="#0E8A63"
        title={t("noteTitle")}
        sub={t("noteSub")}
        style={{ ...k(4), right: 18, bottom: 20 }}
      />
    </>
  );
}

const PICTURES: Record<(typeof SLIDES)[number]["key"], () => ReactNode> = {
  dashboard: () => <Dashboard />,
  teachers: () => <Teachers />,
  guardians: () => <Guardians />,
  results: () => <Results />,
  website: () => <Website />,
};
