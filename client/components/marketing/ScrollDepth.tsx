"use client";

import { useEffect, useRef } from "react";

/*
 * Gives the section it sits in a scroll depth: --p goes 0 -> 1 as the section's top scrolls up
 * through 70% of its height, once a frame at most, for its pictures to drift by (in their CSS).
 * Nothing at all for people who ask for less motion. Renders nothing visible.
 */
export function ScrollDepth() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = ref.current?.closest("section");
    if (!section || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const depth = () => {
      raf = 0;
      const r = section.getBoundingClientRect();
      section.style.setProperty("--p", Math.min(1, Math.max(0, -r.top / (r.height * 0.7))).toFixed(3));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(depth);
    };
    depth();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <span ref={ref} hidden />;
}
