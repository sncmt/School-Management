"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import s from "./MarketingHeader.module.css";

// how far the page scrolls before the bar lifts into the island
const ISLAND_AT_PX = 24;

/*
 * The marketing header's frame (styles: MarketingHeader.module.css): the full-width frosted bar at
 * the top of a page, the floating island once it scrolls ([data-island]), and the line along the
 * island's foot that fills as the page is read (--read, 0 -> 1). Checked once a frame at most.
 */
export function StickyHeader({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [island, setIsland] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      setIsland(window.scrollY > ISLAND_AT_PX);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      ref.current?.style.setProperty("--read", max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : "0");
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <header ref={ref} data-island={island || undefined} className={cn("hp-sans", s.header)}>
      <div className={s.shell}>
        {children}
        <span className={s.progress} aria-hidden />
      </div>
    </header>
  );
}
