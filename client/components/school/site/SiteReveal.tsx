"use client";

import { useEffect } from "react";

/*
 * The school homepage's entrances: every [data-appear] element on the page gets data-in once a
 * part of it is on screen (once each), then data-settled when its fade-up has finished. It also
 * watches for elements added later (the notices loaded on the page, a gallery's "Show all"), so
 * they fade in too. The CSS (globals.css) hides [data-appear] until data-in only where scripts
 * run and motion is welcome, so without this nothing is ever hidden. Renders nothing.
 */
export function SiteReveal() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".site-home") ?? document.body;
    const show = (el: HTMLElement) => {
      el.dataset.in = "";
      const done = () => {
        el.dataset.settled = "";
        el.removeEventListener("transitionend", done);
      };
      el.addEventListener("transitionend", done);
    };

    if (!("IntersectionObserver" in window)) {
      root.querySelectorAll<HTMLElement>("[data-appear]").forEach(show);
      return;
    }

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          show(entry.target as HTMLElement);
          io.unobserve(entry.target);
        }),
      // a little before the bottom edge, so a card is seen arriving rather than already there
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    const watched = new WeakSet<Element>();
    const scan = () =>
      root.querySelectorAll<HTMLElement>("[data-appear]:not([data-in])").forEach((el) => {
        if (watched.has(el)) return;
        watched.add(el);
        io.observe(el);
      });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}

