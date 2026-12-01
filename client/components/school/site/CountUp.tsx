"use client";

import { useEffect, useRef, useState } from "react";

// the digits of the page's language: Bangla ০-৯ or ASCII 0-9
const BN = "০১২৩৪৫৬৭৮৯";
const NUMBER = /[0-9০-৯][0-9০-৯,]*/;

/** "১,২৩৪" or "1,234" as 1234, and whether it was written in Bangla digits. */
const parse = (digits: string) => {
  const bangla = /[০-৯]/.test(digits);
  const ascii = digits.replace(/[০-৯]/g, (d) => String(BN.indexOf(d))).replace(/,/g, "");
  return { n: Number(ascii), bangla, grouped: digits.includes(",") };
};

/** n written as the original was: in its digits, with thousands separated if it had them. */
const write = (n: number, bangla: boolean, grouped: boolean) => {
  const plain = grouped ? n.toLocaleString("en-US") : String(n);
  return bangla ? plain.replace(/[0-9]/g, (d) => BN[Number(d)]) : plain;
};

/*
 * A figure that counts up from 0 the first time it comes into view (1.4s, slowing at the end):
 * the first number in `text` ("১২", "1,234", "100%") counts, the rest of the text stays. Text
 * with no number ("A+") is shown as it is. Before scripts run, and with less motion, the figure
 * is simply its value; screen readers always get the value, never the count.
 */
export function CountUp({ text, duration = 1400 }: { text: string; duration?: number }) {
  const match = text.match(NUMBER);
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(text);

  useEffect(() => {
    const el = ref.current;
    if (!el || !match) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const { n, bangla, grouped } = parse(match[0]);
    if (!n) return;
    const at = (value: number) => text.replace(match[0], write(value, bangla, grouped));

    // already on screen when the page opens? count from there; otherwise wait at 0 till it shows
    let frame = 0;
    setShown(at(0));
    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setShown(at(Math.round(n * eased)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        run();
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
    // the text is the figure's value: a new value starts a new count
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, duration]);

  return (
    <span ref={ref}>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
