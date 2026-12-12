"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { createConstellation } from "./constellation";

/*
 * What moves behind the hero's words. The animation is drawn first and stays until the school's
 * video is actually playing, so there is never an empty frame: no video, a broken link, a format
 * the browser can't play, blocked autoplay or a slow connection all leave the animation showing.
 * Visitors who ask for less motion get one still frame; those saving data get no video download.
 * The video starts muted (browsers block autoplay with sound); a button turns the sound on.
 */
const control =
  "flex size-10 items-center justify-center rounded-full border border-white/40 bg-black/30 text-white transition hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

type Labels = { pause: string; play: string; soundOn: string; soundOff: string };

export function HeroBackdrop({ videoUrl, labels }: { videoUrl: string | null; labels: Labels }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const scene = useRef<ReturnType<typeof createConstellation> | null>(null);
  // still until the visitor's motion setting is known
  const [reduced, setReduced] = useState(true);
  const [useVideo, setUseVideo] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [muted, setMuted] = useState(true);

  const fail = useCallback(() => {
    setUseVideo(false);
    setPlaying(false);
    setMuted(true);
  }, []);

  // decided in the browser, so the video's events can't be missed before the page is interactive
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const update = () => {
      setReduced(query.matches);
      setUseVideo(!!videoUrl && !query.matches && !saveData);
      if (query.matches) setPlaying(false);
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [videoUrl]);

  useEffect(() => {
    const box = root.current;
    const el = canvas.current;
    if (!box || !el) return;
    const created = createConstellation(el);
    scene.current = created;
    const sizes = new ResizeObserver(() => created.resize());
    sizes.observe(el);
    const views = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    views.observe(box);
    const point = (e: PointerEvent) => created.point((e.clientX / window.innerWidth - 0.5) * 2, (e.clientY / window.innerHeight - 0.5) * 2);
    window.addEventListener("pointermove", point, { passive: true });
    return () => {
      sizes.disconnect();
      views.disconnect();
      window.removeEventListener("pointermove", point);
    };
  }, []);

  // the animation runs only while it can be seen
  const animating = !playing && !paused && !reduced && visible;
  useEffect(() => {
    if (!animating) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // a long gap (a hidden tab) doesn't make everything leap
      scene.current?.draw(Math.min((now - last) / 1000, 0.05));
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animating]);

  useEffect(() => {
    const el = video.current;
    if (!useVideo || !el) return;
    if (paused || !visible) {
      el.pause();
      return;
    }
    el.play().catch((error: DOMException) => {
      // AbortError: we paused it ourselves before it had started
      if (error.name === "AbortError") return;
      // some browsers won't resume with sound by themselves: carry on muted
      if (!el.muted) {
        el.muted = true;
        setMuted(true);
        el.play().catch(fail);
      } else fail();
    });
  }, [useVideo, paused, visible, fail]);

  // set on the element inside the click: some phones only allow sound from there
  const toggleSound = () => {
    if (!video.current) return;
    video.current.muted = !muted;
    setMuted(!muted);
  };

  return (
    <>
      <div ref={root} aria-hidden className="absolute inset-0 -z-10">
        <canvas ref={canvas} className={cn("absolute inset-0 size-full transition-opacity duration-700", playing && "opacity-0")} />
        {useVideo && (
          <video
            ref={video}
            src={videoUrl ?? undefined}
            muted={muted}
            loop
            playsInline
            preload="auto"
            tabIndex={-1}
            onPlaying={() => setPlaying(true)}
            onError={fail}
            className={cn("absolute inset-0 size-full object-cover transition-opacity duration-700", playing ? "opacity-100" : "opacity-0")}
          />
        )}
        {/* darkens the middle enough to read over a bright video, more towards the edges */}
        <div
          className={cn(
            "absolute inset-0 bg-[radial-gradient(circle_at_center,rgb(0_0_0/0.25)_0%,rgb(0_0_0/0.55)_100%)] transition-colors duration-700",
            playing && "bg-black/25",
          )}
        />
      </div>

      {!reduced && (
        // above the hero's words, which would otherwise catch the clicks on a phone
        <div className="absolute right-4 bottom-4 z-10 flex gap-2">
          {playing && (
            <button type="button" onClick={toggleSound} aria-label={muted ? labels.soundOn : labels.soundOff} title={muted ? labels.soundOn : labels.soundOff} className={control}>
              {muted ? <VolumeX aria-hidden className="size-4" /> : <Volume2 aria-hidden className="size-4" />}
            </button>
          )}
          <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? labels.play : labels.pause} title={paused ? labels.play : labels.pause} className={control}>
            {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
          </button>
        </div>
      )}
    </>
  );
}
