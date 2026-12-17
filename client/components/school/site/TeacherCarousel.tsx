"use client";

import { useEffect, useRef } from "react";
import "./TeacherCarousel.css";

export type CarouselTeacher = {
  id: string;
  name: string;
  // the line under the name on the card (the designation)
  role: string | null;
  // the label on the back (the specialisation, else the designation)
  tag: string | null;
  degree: string | null;
  // "14+ Years", already written out
  experience: string | null;
  photo: string | null;
};

type Labels = { previous: string; next: string; close: string; degree: string; experience: string; carousel: string };

// subject icons for the back's label; anything else gets the book
const ICON_MATH = '<path d="M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM6 8h5M8.5 5.5v5M14 8h4M6.5 14l4 4M10.5 14l-4 4M14 15h4M14 18h4"/>';
const ICON_SCIENCE = '<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3M8 15h8"/>';
const ICON_BOOK = '<path d="M12 6C10 4 6 4 3 5v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1zM12 6v14"/>';
const iconFor = (tag: string) => (/math|গণিত/i.test(tag) ? ICON_MATH : /scien|physic|chem|bio|বিজ্ঞান|পদার্থ|রসায়ন|জীব/i.test(tag) ? ICON_SCIENCE : ICON_BOOK);

const esc = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

const AR = 643 / 361; // a card's shape (a tall portrait)
const OPEN = 1.5; // how much bigger the opened card is, beside its page
const WMAX = 240;
const WMIN = 150;
const T = 2400; // the fall, in ms
const HEADER = 66; // the sticky header over the page
// where each card falls from: x, y and turn
const CORNERS = [["-95vw", "-95vh", "-28deg"], ["95vw", "-95vh", "28deg"], ["-95vw", "95vh", "20deg"], ["95vw", "95vh", "-20deg"], ["0vw", "-100vh", "12deg"]];
const JITTER = [0, 520, 220, 760, 380];

/*
 * "Our teachers": the school's words on the left, and on the right a row of photo cards. When the
 * section comes into view the cards fall in from the corners, land and bounce; each card has the
 * teacher's name on a stamped chip. Pointing at a card opens it to 1.5 times its size beside a page
 * of details (the others stack to its sides); the arrows and swiping move the row on, one card at a
 * time, round and round.
 *
 * Where the row has no room for a card and its page side by side (a phone, a narrow window), it
 * shows ONE larger card at a time instead, and tapping it turns the card over in place, the same
 * size, to show the page on its back; tap again or press the cross to turn it back.
 *
 * The section scales itself (the --k property) so that, on a desktop, it fits the window. It is all
 * done by hand on the page's elements, as in the mockup, because the cards are moved every frame
 * of their animations; React only draws the section's frame. Colours and sizes are in
 * TeacherCarousel.css and siteText.css.
 */
export function TeacherCarousel({
  label,
  headingLines,
  description,
  teachers,
  labels,
}: {
  label: string;
  headingLines: [string, string];
  description: string;
  teachers: CarouselTeacher[];
  labels: Labels;
}) {
  const section = useRef<HTMLDivElement>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const rowWrap = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const sepBox = useRef<HTMLDivElement>(null);
  const prev = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const sec = section.current;
    const gal = gallery.current;
    const rw = rowWrap.current;
    const rowEl = row.current;
    const seps = sepBox.current;
    const prevBtn = prev.current;
    const nextBtn = next.current;
    if (!sec || !gal || !rw || !rowEl || !seps || !prevBtn || !nextBtn) return;

    const DATA = teachers;
    const N = DATA.length;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ac = new AbortController();
    const on = { signal: ac.signal };
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

    let G = 18;
    let K = 1;
    let V = 4;
    let W = 240;
    let step = 258;
    let CH = 420;
    let RH = 0;
    let SIDE = true;
    let PEEK = 26;
    let PW = 0;
    let PH = 0;
    let IW = 0;
    let baseY = 0;
    let start = 0;
    let hov = -1;
    let busy = false;
    let ready = false;
    let introDone = false;
    let lock = 0;
    const cards: HTMLDivElement[] = [];
    const sepList: HTMLElement[] = [];

    sec.classList.add("js");

    function make(idx: number, extra: string) {
      const d = DATA[idx];
      const a = document.createElement("div");
      a.className = "card" + extra;
      a.tabIndex = 0;
      a.setAttribute("aria-label", d.role ? `${d.name}, ${d.role}` : d.name);
      const photo = d.photo
                ? `<img src="${esc(d.photo)}" alt="${esc(d.name)}" decoding="async">`
        : '<div class="ph" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="34" r="19"/><path d="M12 100c2-27 18-40 38-40s36 13 38 40z"/></svg></div>';
      const facts =
        (d.degree
          ? `<div class="fact"><span><svg viewBox="0 0 24 24"><path d="M12 4L1 9l11 5 9-4.1V16h2V9zM5 13.5V17c2 3 12 3 14 0v-3.5L12 17z"/></svg></span><div><b>${esc(labels.degree)}</b>${esc(d.degree)}</div></div>`
          : "") +
        (d.experience
          ? `<div class="fact"><span><svg viewBox="0 0 24 24"><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z"/></svg></span><div><b>${esc(labels.experience)}</b>${esc(d.experience)}</div></div>`
          : "");
      a.innerHTML =
        `<div class="drop">${photo}<span class="chip"><b>${esc(d.name)}</b>${d.role ? `<span>${esc(d.role)}</span>` : ""}</span></div>` +
        `<div class="info"><button type="button" class="close" aria-label="${esc(labels.close)}"><svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12"/></svg></button>` +
        `<h3>${esc(d.name)}</h3>` +
        (d.tag
          ? `<span class="tag"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconFor(d.tag)}</svg><i></i>${esc(d.tag)}</span>`
          : "") +
        (facts ? `<hr>${facts}` : "") +
        "</div>";
      return a;
    }

    function layout() {
      const avail = gal!.getBoundingClientRect().width - Math.max(34, 52 * K);
      G = Math.round(18 * K);
      const wmin = WMIN * Math.min(1, K);
      V = Math.max(1, Math.min(4, N, Math.floor((avail + G) / (wmin + G))));
      W = Math.min(WMAX * K, (avail - (V - 1) * G) / V);
      let rowW = V * W + (V - 1) * G;
      CH = W * AR; // a card is the photo's shape: nothing cropped
      PEEK = Math.max(14, Math.min(30, rowW * 0.04));
      const room = rowW - (V - 1) * PEEK; // the room left for the opened teacher
      IW = Math.max(250, Math.min(320, room * 0.46));
      PW = Math.min(OPEN * W, room - IW);
      SIDE = PW >= OPEN * W * 0.97 && PW * AR >= 300;
      if (!SIDE) {
        // no room for a card beside its page: one larger card, which turns over in place
        V = 1;
        W = Math.min(avail, Math.max(200, Math.min(420, (innerHeight * 0.7) / AR)));
        rowW = W;
        CH = W * AR;
        PW = W;
        IW = W;
        PH = CH;
      }
      PW = Math.round(PW);
      IW = Math.round(IW);
      PH = SIDE ? Math.round(PW * AR) : Math.round(CH);
      step = W + G;
      RH = Math.round(SIDE ? Math.max(CH, PH) : CH);
      baseY = Math.round((RH - CH) / 2);
      rw!.classList.toggle("flip", !SIDE);
      rw!.style.width = rowW + "px";
      rowEl!.style.width = rowW + "px";
      rowEl!.style.setProperty("--w", W + "px");
      rowEl!.style.setProperty("--chh", CH + "px");
      rowEl!.style.setProperty("--pw", PW + "px");
      rowEl!.style.setProperty("--ph", PH + "px");
      rowEl!.style.setProperty("--iw", IW + "px");
      rowEl!.style.setProperty("--ih", PH + "px");
      while (cards.length > V) cards.pop()!.remove();
      while (cards.length < V) {
        const c = make((start + cards.length) % N, introDone ? " in fresh rest" : "");
        if (introDone) (c.firstChild as HTMLElement).classList.add("landed");
        cards.push(c);
        rowEl!.appendChild(c);
      }
      while (sepList.length > V - 1) sepList.pop()!.remove();
      while (sepList.length < V - 1) {
        const sp = document.createElement("i");
        sp.className = "sep";
        seps!.appendChild(sp);
        sepList.push(sp);
      }
      sepList.forEach((sp) => {
        sp.style.top = Math.round(baseY + CH * 0.08) + "px";
        sp.style.height = Math.round(CH * 0.84) + "px";
      });
      place(-1, false);
      rw!.style.setProperty("--ch", baseY * 2 + Math.round(CH) + "px");
    }

    // The opened card grows to 1.5x and unfolds its page beside it, the cards before it stacking on
    // its left and those after it on its right. With one card (a phone) it only turns over.
    function place(h: number, anim: boolean) {
      hov = h;
      const n = cards.length;
      const rowW = V * W + (V - 1) * G;
      const isOpen = h >= 0;
      const ease = "cubic-bezier(.2,.8,.2,1)";
      const xs: number[] = [];
      const ys: number[] = [];
      const ws: number[] = [];
      const hs: number[] = [];
      const zs: (number | string)[] = [];
      const rots: number[] = [];
      cards.forEach((_, i) => {
        xs[i] = i * step;
        ys[i] = baseY;
        ws[i] = W;
        hs[i] = CH;
        zs[i] = "";
        rots[i] = 0;
      });
      let rowH = RH;
      if (isOpen) {
        const groupW = SIDE ? PW + IW : PW;
        const free = rowW - groupW;
        const L = h;
        const R = n - 1 - h;
        let gx = Math.max(L * PEEK, Math.min(free - R * PEEK, h * step + W / 2 - groupW / 2));
        if (n === 1 || gx < 0 || gx > free) gx = free / 2;
        const sh = CH * 0.86;
        const sw = W * 0.86;
        cards.forEach((_, i) => {
          if (i === h) {
            xs[i] = gx;
            ys[i] = Math.max(0, (RH - PH) / 2);
            ws[i] = PW;
            hs[i] = PH;
            zs[i] = 20;
            return;
          }
          const d = i - h;
          ws[i] = sw;
          hs[i] = sh;
          ys[i] = SIDE ? (RH - sh) / 2 : (PH - sh) / 2;
          zs[i] = 10 - Math.abs(d);
          rots[i] = d < 0 ? -2.5 : 2.5;
          xs[i] = d < 0 ? gx - Math.abs(d) * PEEK : gx + groupW - sw + d * PEEK;
        });
        if (!SIDE) {
          ys[h] = 0;
          rowH = Math.max(RH, PH);
        }
      }
      rw!.classList.toggle("hovering", isOpen);
      rowEl!.style.height = Math.round(rowH) + "px";
      cards.forEach((c, i) => {
        const drop = c.firstChild as HTMLElement;
        const open = isOpen && i === h;
        c.style.transition = anim ? `transform .55s ${ease},width .55s ${ease}` : "none";
        c.style.width = Math.round(ws[i]) + "px";
        c.style.transform = `translate(${Math.round(xs[i])}px,${Math.round(ys[i])}px) rotate(${rots[i]}deg)`;
        c.style.zIndex = String(zs[i]);
        drop.style.height = Math.round(hs[i]) + "px";
        c.classList.toggle("open", open);
        c.classList.toggle("squeezed", isOpen && !open);
        c.setAttribute("aria-expanded", String(open));
      });
      sepList.forEach((sp, j) => {
        sp.style.transition = anim ? `transform .5s ${ease}` : "none";
        sp.style.transform = `translateX(${Math.round(j * step + W + G / 2)}px)`;
      });
    }

    function setHover(i: number) {
      if (!ready || busy || i === hov || Date.now() < lock) return;
      lock = Date.now() + 450;
      place(i, !reduce);
    }
    function close() {
      lock = Date.now() + 450;
      if (hov >= 0) place(-1, !reduce);
    }
    const cardOf = (target: EventTarget | null) => (target instanceof Element ? (target.closest(".card") as HTMLDivElement | null) : null);

    // mouse: hover opens; touch: tap opens, tap again or the cross closes
    rowEl.addEventListener(
      "pointermove",
      (e) => {
        if (!SIDE || (e.pointerType && e.pointerType !== "mouse")) return;
        const i = cards.indexOf(cardOf(e.target)!);
        if (i >= 0) setHover(i);
      },
      on,
    );
    rowEl.addEventListener(
      "pointerleave",
      (e) => {
        if (SIDE && e.pointerType === "mouse" && !busy && hov >= 0) close();
      },
      on,
    );
    rowEl.addEventListener(
      "focusin",
      (e) => {
        const t = e.target as HTMLElement;
        if (!t.classList.contains("card") || !t.matches(":focus-visible")) return;
        const i = cards.indexOf(t as HTMLDivElement);
        if (i >= 0) {
          lock = 0;
          setHover(i);
        }
      },
      on,
    );
    // keys only count while focus is in this section (the page has others)
    addEventListener(
      "keydown",
      (e) => {
        if (!sec.contains(document.activeElement)) return;
        if (e.key === "Escape") close();
        const i = cards.indexOf(document.activeElement as HTMLDivElement);
        if (i >= 0 && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          lock = 0;
          setHover(i);
        }
        if (e.key === "ArrowRight") shift(1);
        else if (e.key === "ArrowLeft") shift(-1);
      },
      on,
    );
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (!rowEl.contains(e.target as Node) && hov >= 0 && !busy) close();
      },
      on,
    );

    // scale everything so a desktop's whole section fits the window
    function fit() {
      if (matchMedia("(max-width:900px)").matches) {
        K = 0.85;
        sec!.style.setProperty("--k", "1");
        layout();
        return;
      }
      let k = 1.2;
      const target = innerHeight - HEADER - 6;
      for (let n = 0; n < 8; n++) {
        K = k;
        sec!.style.setProperty("--k", String(k));
        layout();
        const h = sec!.offsetHeight;
        if (h <= target || k <= 0.75) break;
        k = Math.max(0.75, ((k * target) / h) * 0.99);
      }
    }
    fit();
    if (document.fonts?.ready) document.fonts.ready.then(() => !ac.signal.aborted && fit());
    let vw = innerWidth;
    let vh = innerHeight;
    let resizeTimer = 0;
    addEventListener(
      "resize",
      () => {
        // a phone's address bar growing and shrinking is not a resize
        if (innerWidth === vw && Math.abs(innerHeight - vh) < 120) return;
        vw = innerWidth;
        vh = innerHeight;
        clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => !busy && fit(), 150);
      },
      on,
    );

    rowEl.addEventListener(
      "animationend",
      (e) => {
        const d = e.target as HTMLElement;
        if (!d.classList?.contains("drop")) return;
        if (e.animationName === "tc-fall") {
          d.classList.add("landed");
          d.parentElement!.classList.add("rest");
        }
        if (e.animationName === "tc-hop") d.classList.remove("hop");
      },
      on,
    );

    function intro() {
      sec!.classList.add("in"); // the words: a quick appear
      cards.forEach((c, i) => {
        // the cards: a drop from each corner
        const k = CORNERS[i % CORNERS.length];
        const j = JITTER[i % JITTER.length] + 300;
        c.style.setProperty("--sx", k[0]);
        c.style.setProperty("--sy", k[1]);
        c.style.setProperty("--r", k[2]);
        c.style.setProperty("--d", j + "ms");
        c.classList.add("in");
      });
      later(
        () => {
          introDone = true;
          ready = true;
          rw!.classList.add("ready");
          idle();
        },
        reduce ? 0 : T + JITTER[3] + 1600,
      );
    }

    // dir 1 = next: the first card zooms into a point and the rest are pushed along, a new card
    // growing from a point at the far end
    function shift(dir: number) {
      if (!ready || busy || N < 2) return;
      busy = true;
      if (hov >= 0) place(-1, false);
      let out: HTMLDivElement;
      let inc: HTMLDivElement;
      if (dir > 0) {
        out = cards.shift()!;
        inc = make((start + V) % N, " in fresh landed rest");
        start = (start + 1) % N;
        cards.push(inc);
      } else {
        out = cards.pop()!;
        start = (start - 1 + N) % N;
        inc = make(start, " in fresh landed rest");
        cards.unshift(inc);
      }
      (inc.firstChild as HTMLElement).classList.add("landed");
      rowEl!.appendChild(inc);
      place(-1, false);
      const outX = dir > 0 ? 0 : (V - 1) * step;
      if (reduce) {
        out.remove();
        busy = false;
        return;
      }
      cards.forEach((c, i) => {
        const x = i * step;
        if (c === inc) {
          c.animate(
            [
              { transform: `translate(${x}px,${baseY}px) scale(0)`, opacity: 0 },
              { transform: `translate(${x}px,${baseY}px) scale(1.05)`, opacity: 1, offset: 0.7 },
              { transform: `translate(${x}px,${baseY}px) scale(1)`, opacity: 1 },
            ],
            { duration: 900, delay: 150, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" },
          );
        } else {
          c.animate([{ transform: `translate(${(i + dir) * step}px,${baseY}px)` }, { transform: `translate(${x}px,${baseY}px)` }], {
            duration: 900,
            easing: "cubic-bezier(.3,1.2,.4,1)",
          });
        }
      });
      out.style.zIndex = "0";
      out.style.pointerEvents = "none";
      out.animate(
        [
          { transform: `translate(${outX}px,${baseY}px) scale(1)`, opacity: 1 },
          { transform: `translate(${outX}px,${baseY}px) scale(.35)`, opacity: 1, offset: 0.75 },
          { transform: `translate(${outX}px,${baseY}px) scale(0)`, opacity: 0 },
        ],
        { duration: 600, easing: "cubic-bezier(.65,0,.85,.4)", fill: "forwards" },
      ).onfinish = () => out.remove();
      later(() => (busy = false), 1000);
    }
    nextBtn.addEventListener("click", () => shift(1), on);
    prevBtn.addEventListener("click", () => shift(-1), on);

    let sx: number | null = null;
    let swiped = false;
    rowEl.addEventListener(
      "pointerdown",
      (e) => {
        sx = e.clientX;
        swiped = false;
      },
      on,
    );
    rowEl.addEventListener(
      "pointerup",
      (e) => {
        if (sx === null) return;
        const dx = e.clientX - sx;
        sx = null;
        if (Math.abs(dx) > 50) {
          swiped = true;
          shift(dx < 0 ? 1 : -1);
        }
      },
      on,
    );
    rowEl.addEventListener(
      "click",
      (e) => {
        if (swiped) {
          swiped = false;
          return;
        }
        const target = e.target as Element;
        if (target.closest(".close")) {
          e.stopPropagation();
          (document.activeElement as HTMLElement | null)?.blur();
          close();
          return;
        }
        const i = cards.indexOf(cardOf(target)!);
        if (i < 0 || (SIDE && target.closest(".info"))) return;
        if (i !== hov) {
          lock = 0;
          setHover(i);
        } else if ((e as PointerEvent).pointerType === "touch" || !SIDE) close(); // turned over: tap to turn it back
      },
      on,
    );

    // now and then one card gives a small hop
    let idleTimer = 0;
    function idle() {
      if (reduce) return;
      idleTimer = window.setInterval(() => {
        if (document.hidden || busy) return;
        const c = cards[Math.floor(Math.random() * cards.length)];
        const d = c?.firstChild as HTMLElement | undefined;
        if (!d || hov >= 0 || c.matches(":hover,:focus-visible") || !d.classList.contains("landed")) return;
        d.classList.add("hop");
      }, 5200);
    }

    let io: IntersectionObserver | null = null;
    if (reduce || !("IntersectionObserver" in window)) intro();
    else {
      io = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          intro();
          io?.disconnect();
        }
      }, { threshold: 0.15 });
      io.observe(sec);
    }

    return () => {
      ac.abort();
      io?.disconnect();
      timers.forEach(clearTimeout);
      clearTimeout(resizeTimer);
      clearInterval(idleTimer);
      sec.classList.remove("js", "in");
      rw.classList.remove("ready", "hovering", "flip");
      rowEl.querySelectorAll(".card").forEach((c) => c.remove());
      seps.innerHTML = "";
    };
  }, [teachers, labels]);

  return (
    <div ref={section} className="tc">
      <div className="col">
        <div className="left">
          <span className="pill fx">
            <svg viewBox="0 0 48 30" aria-hidden="true">
              <circle cx="24" cy="6.5" r="5.5" />
              <circle cx="8.5" cy="10.5" r="4.5" />
              <circle cx="39.5" cy="10.5" r="4.5" />
              <path d="M12.5 30v-5a11.5 11.5 0 0 1 23 0v5zM0 30v-4a8 8 0 0 1 6-7.7A13 13 0 0 0 4.5 25v5zM48 30v-4a8 8 0 0 0-6-7.7A13 13 0 0 1 43.5 25v5z" />
            </svg>
            <span className="vsep" aria-hidden="true" />
            <span className="label">{label}</span>
          </span>
          <h2 id="teachers-title">
            <span className="ln">
              <span>{headingLines[0]}</span>
            </span>
            <em className="ln">
              <span>{headingLines[1]}</span>
            </em>
          </h2>
          <p className="desc fx">{description}</p>
        </div>
      </div>

      <div ref={gallery} className="gallery lg:mt-24">
        <div ref={rowWrap} className="rw">
          <div ref={row} className="row" role="region" aria-roledescription="carousel" aria-label={labels.carousel}>
            <div ref={sepBox} className="seps" aria-hidden="true" />
          </div>
          <button ref={prev} type="button" className="arrow prev" aria-label={labels.previous} hidden={teachers.length < 2}>
            <svg viewBox="0 0 24 24">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button ref={next} type="button" className="arrow next" aria-label={labels.next} hidden={teachers.length < 2}>
            <svg viewBox="0 0 24 24">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
