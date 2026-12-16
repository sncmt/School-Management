"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./SiteFooter.module.css";

/*
 * Wraps the footer so its skyline draws itself once, when the footer first comes into view (the
 * CSS holds the timing; this only says when). Without scripts, with less motion, or when the page
 * opens already scrolled to the bottom, the skyline is simply there.
 */
export function FooterStage({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"static" | "waiting" | "play">("static");

  useEffect(() => {
    const box = root.current;
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // the footer is short: when it is already in view as the page opens, nothing waits
    if (box.getBoundingClientRect().top < window.innerHeight * 0.85) return;
    setState("waiting");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setState("play");
      },
      { threshold: 0.15 },
    );
    io.observe(box);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className={styles.stage} data-state={state}>
      {children}
    </div>
  );
}
