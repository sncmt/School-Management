"use client";

import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { SchoolSite } from "@/lib/site";
import { cn } from "@/lib/utils";
import styles from "./GallerySection.module.css";

type Photo = SchoolSite["gallery"][number];
type Labels = {
  viewAll: string;
  viewFewer: string;
  // texts with {placeholders} filled in here, so this component needs no translations of its own
  open: string;
  openNamed: string;
  counter: string;
  previous: string;
  next: string;
  close: string;
};

// a swipe shorter than this is a tap
const SWIPE_PX = 40;
// the mosaic holds six; any more wait behind "View all photos"
const MOSAIC = 6;

const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, key) => String(values[key]));

/*
 * The gallery: a heading with a drawn picture-frame crest, the mosaic, and the viewer. When the
 * section first comes into view the crest draws, the heading rises and the pictures open like
 * shutters and develop from white (the CSS holds the timing; this only says when). Without
 * scripts, with less motion, or when the page opens already scrolled past it, nothing is held back.
 */
export function GalleryBoard({ photos, title, subtitle, labels }: { photos: Photo[]; title: string; subtitle: string; labels: Labels }) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"static" | "waiting" | "play">("static");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const touchStart = useRef<number | null>(null);

  const mosaic = photos.slice(0, MOSAIC);
  const rest = photos.slice(MOSAIC);
  const count = photos.length;
  const go = (step: number) => setOpen((i) => (i === null ? i : (i + step + count) % count));
  const current = open === null ? null : photos[open];

  useEffect(() => {
    const box = root.current;
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (box.getBoundingClientRect().bottom < 0) return;
    setState("waiting");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setState("play");
      },
      { threshold: 0.25 },
    );
    io.observe(box);
    return () => io.disconnect();
  }, []);

  // the arrow keys move through the pictures while one is open
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- go only reads the count
  }, [open === null, count]);

  const tile = (photo: Photo, index: number, className: string, style: CSSProperties) => (
    <li key={photo.id} className={className} style={style}>
      <button
        type="button"
        onClick={() => setOpen(index)}
        aria-label={photo.caption ? fill(labels.openNamed, { caption: photo.caption }) : fill(labels.open, { number: index + 1 })}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- signed or public storage links */}
        <img src={photo.image} alt={photo.caption ?? ""} loading="lazy" decoding="async" />
        <b aria-hidden />
        {photo.caption && <span>{photo.caption}</span>}
      </button>
    </li>
  );

  return (
    <div ref={root} className={styles.stage} data-state={state} style={{ "--n": mosaic.length } as CSSProperties}>
      <div className={styles.canvas}>
        <header className={styles.head}>
          <h2 id="gallery-title">{title}</h2>
          <p>{subtitle}</p>
        </header>

        <ul className={styles.mosaic} data-count={mosaic.length}>
          {mosaic.map((photo, i) => tile(photo, i, cn(styles.item, styles[`g${i}`]), { "--i": i } as CSSProperties))}
        </ul>

        {all && rest.length > 0 && (
          <ul className={styles.more}>
            {rest.map((photo, i) => tile(photo, MOSAIC + i, styles.item, { "--i": i % 4 } as CSSProperties))}
          </ul>
        )}

        {rest.length > 0 && (
          <div className={styles.viewAll}>
            <i aria-hidden />
            <button type="button" aria-expanded={all} onClick={() => setAll((a) => !a)}>
              {all ? labels.viewFewer : labels.viewAll}
              <span aria-hidden>{all ? "↑" : <ArrowRight className="size-[1.1em]" />}</span>
            </button>
            <i aria-hidden />
          </div>
        )}
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent
          showCloseButton={false}
          className="max-h-[100dvh] max-w-[100vw] gap-0 border-0 bg-transparent p-0 shadow-none sm:max-w-[min(1100px,95vw)]"
          onTouchStart={(e) => (touchStart.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchStart.current === null) return;
            const dx = e.changedTouches[0].clientX - touchStart.current;
            touchStart.current = null;
            if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
          }}
        >
          {current && (
            <figure className="relative flex flex-col items-center">
              <DialogTitle className="sr-only">{current.caption ?? fill(labels.open, { number: open! + 1 })}</DialogTitle>
              <DialogDescription className="sr-only">{fill(labels.counter, { current: open! + 1, total: count })}</DialogDescription>
              {/* eslint-disable-next-line @next/next/no-img-element -- signed or public storage links */}
              <img
                key={current.id}
                src={current.image}
                alt={current.caption ?? ""}
                className="animate-in fade-in max-h-[80dvh] w-auto max-w-full rounded-[8px] object-contain shadow-2xl duration-300"
              />
              <figcaption className="mt-4 flex w-full items-center justify-between gap-4 px-2 text-sm text-white">
                <span className="min-w-0 truncate">{current.caption}</span>
                <span className="shrink-0 text-white/70 tabular-nums">{fill(labels.counter, { current: open! + 1, total: count })}</span>
              </figcaption>

              {count > 1 && (
                <>
                  <ViewerButton label={labels.previous} onClick={() => go(-1)} className="top-1/2 left-2 -translate-y-1/2 sm:-left-14">
                    <ChevronLeft className="size-5" />
                  </ViewerButton>
                  <ViewerButton label={labels.next} onClick={() => go(1)} className="top-1/2 right-2 -translate-y-1/2 sm:-right-14">
                    <ChevronRight className="size-5" />
                  </ViewerButton>
                </>
              )}
              <ViewerButton label={labels.close} onClick={() => setOpen(null)} className="-top-2 right-2 sm:-top-12 sm:right-0">
                <X className="size-5" />
              </ViewerButton>
            </figure>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ViewerButton({ label, onClick, className, children }: { label: string; onClick: () => void; className: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`absolute flex size-10 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-white hover:text-slate-900 ${className}`}
    >
      {children}
    </button>
  );
}
