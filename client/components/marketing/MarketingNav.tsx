"use client";

import { ChevronRight, Smartphone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { contactHref } from "@/lib/marketing/packages";
import { MARKETING_SECTIONS, sectionHref } from "@/lib/marketing/sections";
import { jumpToSection, useActiveSection } from "@/lib/useSectionNav";
import { cn } from "@/lib/utils";
import s from "./MarketingHeader.module.css";
import { MarketingLanguage } from "./MarketingLanguage";
import { SchoolLoginDialog } from "./SchoolLoginDialog";

// the order the bar's parts come in on load (MarketingHeader.module.css, .ent); the name is 0
const enter = (n: number) => ({ "--e": n }) as CSSProperties;

type Item = { key: string; href: string; label: string; current: boolean; app?: boolean; onClick?: (e: MouseEvent) => void };

/*
 * The marketing header's menu (styles: MarketingHeader.module.css). From 1100px the homepage's
 * sections in a row beside the logo, then the contact and app pages: a soft pill follows the pointer
 * over them, and a short teal bar sits under the one in view (a section on the homepage, or the
 * page you are on) and springs to the next. Then the language, "Log in" and "Get started".
 * Narrower, a ☰ unrolls the links under the bar over a dimmed page (on a phone the language and
 * "Log in" move into it too); a link, a tap outside or Escape rolls it up.
 * On the homepage a section's link scrolls to it; on another page it goes back to it.
 */
export function MarketingNav() {
  const t = useTranslations("marketing.nav");
  const locale = useLocale();
  const pathname = usePathname();
  const onHome = pathname === "/";
  const active = useActiveSection([...MARKETING_SECTIONS]);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Escape rolls the menu up
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const items: Item[] = [
    ...MARKETING_SECTIONS.map((section) => ({
      key: section,
      href: sectionHref(section, onHome),
      label: t(section),
      current: onHome && active === section,
      onClick: (e: MouseEvent) => {
        setOpen(false);
        if (onHome) jumpToSection(section, "/", e);
      },
    })),
    { key: "contact", href: contactHref(), label: t("contact"), current: pathname === "/contact" },
    { key: "app", href: "/app", label: t("app"), current: pathname === "/app", app: true },
  ];
  const currentKey = items.find((item) => item.current)?.key ?? null;

  // the pill under the pointer and the bar under the current link
  const row = useRef<HTMLElement>(null);
  const hover = useRef<HTMLSpanElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const links = useRef<Record<string, HTMLAnchorElement | null>>({});

  const onEnter = (key: string) => {
    const pill = hover.current;
    const link = links.current[key];
    if (!pill || !link) return;
    // it appears where the pointer comes in, then glides from link to link
    if (!pill.hasAttribute("data-show")) {
      pill.style.transition = "none";
      pill.style.left = `${link.offsetLeft}px`;
      pill.style.width = `${link.offsetWidth}px`;
      void pill.offsetWidth;
      pill.style.transition = "";
    }
    pill.style.left = `${link.offsetLeft}px`;
    pill.style.width = `${link.offsetWidth}px`;
    pill.dataset.show = "";
  };

  useLayoutEffect(() => {
    const bar = mark.current;
    const nav = row.current;
    if (!bar || !nav) return;
    const place = (slide: boolean) => {
      const link = currentKey ? links.current[currentKey] : null;
      if (!link || !link.offsetWidth) {
        delete bar.dataset.show;
        return;
      }
      // the first time (or after none was current) it appears in place; after that it springs across
      if (!slide || !bar.hasAttribute("data-show")) bar.style.transition = "none";
      bar.style.left = `${link.offsetLeft + link.offsetWidth / 2 - 9}px`;
      void bar.offsetWidth;
      bar.style.transition = "";
      bar.dataset.show = "";
    };
    place(true);
    const observer = new ResizeObserver(() => place(false));
    observer.observe(nav);
    void document.fonts?.ready.then(() => place(false));
    return () => observer.disconnect();
  }, [currentKey, locale]);

  const link = (item: Item, i: number) => (
    <Link
      key={item.key}
      ref={(el) => {
        links.current[item.key] = el;
      }}
      href={item.href}
      onClick={item.onClick}
      onPointerEnter={() => onEnter(item.key)}
      aria-current={item.current ? (item.key in SECTION_KEYS ? "location" : "page") : undefined}
      className={cn(s.link, s.ent)}
      style={enter(i + 1)}
    >
      {item.app && <Smartphone aria-hidden strokeWidth={1.9} />}
      {item.label}
    </Link>
  );

  const login = (className: string, style?: CSSProperties): ReactNode => (
    <SchoolLoginDialog
      trigger={
        <button type="button" className={className} style={style}>
          {t("login")}
        </button>
      }
    />
  );

  return (
    <>
      <nav
        ref={row}
        aria-label={t("menu")}
        className={s.links}
        onPointerLeave={() => {
          if (hover.current) delete hover.current.dataset.show;
        }}
      >
        <span ref={hover} className={s.hover} aria-hidden />
        {items.map(link)}
        <span ref={mark} className={s.mark} aria-hidden />
      </nav>

      <div className={s.end}>
        <div className={s.wide}>
          <MarketingLanguage className={s.ent} style={enter(6)} />
          {login(cn(s.login, s.ent), enter(7))}
        </div>
        <Link href={contactHref()} onClick={() => setOpen(false)} className={cn(s.start, s.ent)} style={enter(8)}>
          {t("start")}
        </Link>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="marketing-menu"
          aria-label={open ? t("close") : t("menu")}
          className={cn(s.burger, s.ent)}
          style={enter(9)}
        >
          <i />
          <i />
          <i />
        </button>
      </div>

      {/* under 1100px: the links unrolled under the bar (inert while rolled up) */}
      <div id="marketing-menu" className={s.drawer} data-open={open || undefined} inert={!open}>
        {items.map((item, i) => (
          <Link
            key={item.key}
            href={item.href}
            onClick={(e) => {
              setOpen(false);
              item.onClick?.(e);
            }}
            aria-current={item.current ? (item.key in SECTION_KEYS ? "location" : "page") : undefined}
            className={s.row}
            style={{ "--r": i } as CSSProperties}
          >
            {item.label}
            {item.app ? <Smartphone aria-hidden strokeWidth={1.9} /> : <ChevronRight aria-hidden strokeWidth={2} />}
          </Link>
        ))}
        <div className={s.drawerFoot} style={{ "--r": items.length } as CSSProperties}>
          <MarketingLanguage />
          {login(s.drawerLogin)}
        </div>
      </div>

      {mounted &&
        createPortal(<div className={s.scrim} data-open={open || undefined} onClick={() => setOpen(false)} aria-hidden />, document.body)}
    </>
  );
}

// the homepage's sections, as keys (a current section is a "location"; a current page is a "page")
const SECTION_KEYS: Record<string, true> = Object.fromEntries(MARKETING_SECTIONS.map((section) => [section, true]));
