"use client";

import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useLocaleChoice } from "@/components/i18n/LanguageSwitcher";
import { localeLabels, locales, type Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import s from "./MarketingHeader.module.css";

/*
 * বাংলা | English for the marketing header: a dark thumb under the chosen one that slides across
 * as soon as the other is picked (the page follows in the new language a moment later).
 */
export function MarketingLanguage({ className, style }: { className?: string; style?: CSSProperties }) {
  const t = useTranslations("common");
  const { current, choose, pending } = useLocaleChoice();
  const [picked, setPicked] = useState<Locale>(current);
  const box = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);

  // follow the language the page is in (after a pick, or a change elsewhere)
  useEffect(() => setPicked(current), [current]);

  // the thumb under the chosen button: placed at once the first time, sliding after that
  useLayoutEffect(() => {
    const group = box.current;
    const bar = thumb.current;
    if (!group || !bar) return;
    const place = () => {
      const on = group.querySelector<HTMLElement>('button[aria-pressed="true"]');
      if (!on) return;
      bar.style.left = `${on.offsetLeft}px`;
      bar.style.width = `${on.offsetWidth}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(group);
    void document.fonts?.ready.then(place);
    const ready = requestAnimationFrame(() => (group.dataset.ready = ""));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(ready);
    };
  }, [picked]);

  return (
    <div
      ref={box}
      role="group"
      aria-label={t("language")}
      data-pending={pending || undefined}
      className={cn(s.lang, className)}
      style={style}
    >
      <span ref={thumb} className={s.thumb} aria-hidden />
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-pressed={locale === picked}
          onClick={() => {
            setPicked(locale);
            choose(locale);
          }}
        >
          {localeLabels[locale]}
        </button>
      ))}
    </div>
  );
}
