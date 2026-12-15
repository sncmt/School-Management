"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./PrincipalSection.module.css";

/*
 * The principal's section, arriving once when it comes into view: the stack of sheets is dealt,
 * then the message is written word by word (the CSS holds the timing). The sheets also lean
 * away from a mouse pointer. Without scripts, with less motion, or when the page opens already
 * scrolled past it, nothing is held back or moved.
 */
export function PrincipalStage({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"static" | "waiting" | "play">("static");

  useEffect(() => {
    const box = root.current;
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // the sheets lean away from the pointer (mouse only: a finger has no "hover")
    const stack = box.querySelector<HTMLElement>("[data-lean]");
    const cleanups: (() => void)[] = [];
    if (stack && window.matchMedia("(hover: hover)").matches) {
      const move = (e: PointerEvent) => {
        const r = stack.getBoundingClientRect();
        stack.style.setProperty("--mx", String(((e.clientX - r.left) / r.width - 0.5) * 2));
        stack.style.setProperty("--my", String(((e.clientY - r.top) / r.height - 0.5) * 2));
      };
      const leave = () => {
        stack.style.setProperty("--mx", "0");
        stack.style.setProperty("--my", "0");
      };
      stack.addEventListener("pointermove", move);
      stack.addEventListener("pointerleave", leave);
      cleanups.push(() => {
        stack.removeEventListener("pointermove", move);
        stack.removeEventListener("pointerleave", leave);
      });
    }

    // already scrolled past it (a reload further down): leave it as it is
    if (box.getBoundingClientRect().bottom >= 0) {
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
      cleanups.push(() => io.disconnect());
    }

    return () => cleanups.forEach((fn) => fn());
  }, []);

  return (
    <div ref={root} className={styles.stage} data-state={state}>
      {children}
    </div>
  );
}
