"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./AboutSection.module.css";

/*
 * The about section's opening, once, when it comes into view: a closed book with the school's name
 * drops in, swings open, and its accent pages draw back to show the section. Without scripts, with
 * less motion or below 1024px there is no book, and the content is never held back without it.
 */
export function AboutStage({ cover, children }: { cover: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"static" | "waiting" | "play">("static");

  useEffect(() => {
    const box = root.current;
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // already scrolled past it (a reload further down): leave it open
    if (box.getBoundingClientRect().bottom < 0) return;
    setState("waiting");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setState("play");
      },
      { threshold: 0.3 },
    );
    io.observe(box);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className={styles.stage} data-state={state}>
      {children}
      {state !== "static" && (
        <div className={styles.intro} aria-hidden>
          <div className={styles.drop}>
            <div className={styles.book}>
              <div className={styles.leftPage} />
              <div className={styles.leaf}>
                <div className={styles.rightPage} />
                <div className={styles.cover}>
                  {cover}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
