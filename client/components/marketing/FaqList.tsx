"use client";

import { CreditCard, Layers, MessageSquareText, Plus, ShieldCheck, Smartphone, Sparkles, Wifi, Wrench, type LucideIcon } from "lucide-react";
import { useId, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import s from "./Faq.module.css";
import { RevealOnScroll } from "./RevealOnScroll";

// each question's look, by its key (marketing.faq.items.*): icon, soft colour (tint) and ink
const LOOKS: Record<string, { Icon: LucideIcon; tint: string; ink: string }> = {
  start: { Icon: Wrench, tint: "#D9F7EC", ink: "#0E8A63" },
  internet: { Icon: Wifi, tint: "#DDEEFF", ink: "#2563EB" },
  sms: { Icon: MessageSquareText, tint: "#FFE3E8", ink: "#E11D48" },
  online: { Icon: CreditCard, tint: "#FFF0CC", ink: "#B7791F" },
  tracks: { Icon: Layers, tint: "#DDEEFF", ink: "#2563EB" },
  safety: { Icon: ShieldCheck, tint: "#ECE6FF", ink: "#7C3AED" },
  custom: { Icon: Sparkles, tint: "#FFF0CC", ink: "#B7791F" },
  app: { Icon: Smartphone, tint: "#D5F5F1", ink: "#0F766E" },
};
// a question without its own look (a new one) takes the teal one
const FALLBACK = { Icon: Sparkles, tint: "#D5F5F1", ink: "#0F766E" };

/*
 * The questions as an accordion, one open at a time (the first to start with): each is a button
 * that says whether its answer is open (aria-expanded) and controls its answer region. They slide in
 * from the right as they come into view (RevealOnScroll); the rest is in Faq.module.css.
 */
export function FaqList({ items }: { items: { key: string; q: string; a: string }[] }) {
  const id = useId();
  const [open, setOpen] = useState<number | null>(0);

  return (
    <RevealOnScroll className={s.list}>
      {items.map((item, i) => {
        const look = LOOKS[item.key] ?? FALLBACK;
        const isOpen = open === i;
        return (
          <div
            key={item.key}
            data-reveal
            className={cn(s.item, isOpen && s.open)}
            style={{ "--tint": look.tint, "--ink": look.ink, "--i": i } as CSSProperties}
          >
            <h3>
              <button
                type="button"
                id={`${id}-q${i}`}
                className={s.q}
                aria-expanded={isOpen}
                aria-controls={`${id}-a${i}`}
                onClick={() => setOpen(isOpen ? null : i)}
              >
                <span className={s.icon} aria-hidden>
                  <look.Icon strokeWidth={1.9} />
                </span>
                <span className={s.text}>{item.q}</span>
                <span className={s.pm} aria-hidden>
                  <Plus strokeWidth={2.4} />
                </span>
              </button>
            </h3>
            <div id={`${id}-a${i}`} role="region" aria-labelledby={`${id}-q${i}`} className={s.answer}>
              <div>
                <p>{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </RevealOnScroll>
  );
}
