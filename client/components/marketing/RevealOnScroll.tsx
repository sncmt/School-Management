"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/*
 * Reveals cards as they come into view, once each: every [data-reveal] element inside gets
 * data-in when a fifth of it is on screen, then data-settled when its entrance has finished (so its
 * hover answers at once, without the entrance's stagger delay). The CSS hides [data-reveal] until
 * data-in only where scripts run and motion is welcome, so without this nothing is ever hidden.
 * It renders the element that holds the cards (a grid, a list), so the layout is unchanged.
 */
export function RevealOnScroll({ children, className, style, as: Tag = "div" }: { children: ReactNode; className?: string; style?: CSSProperties; as?: "div" | "ul" }) {
  const ref = useRef<HTMLDivElement & HTMLUListElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>("[data-reveal]")];
    const settle = (el: HTMLElement) => {
      const done = () => {
        el.dataset.settled = "";
        el.removeEventListener("transitionend", done);
      };
      el.addEventListener("transitionend", done);
    };
    const show = (el: HTMLElement) => {
      el.dataset.in = "";
      settle(el);
    };
    if (!("IntersectionObserver" in window)) {
      items.forEach(show);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          show(entry.target as HTMLElement);
          observer.unobserve(entry.target);
        }),
      { threshold: 0.2 },
    );
    items.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <Tag ref={ref} className={className} style={style}>
      {children}
    </Tag>
  );
}
