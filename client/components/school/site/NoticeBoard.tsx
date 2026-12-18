"use client";

import type { LucideIcon } from "lucide-react";
import { ArrowRight, CalendarDays, ChevronDown, ChevronRight, ClipboardList, Megaphone, Paperclip, PartyPopper, Pin, ReceiptText, TriangleAlert } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { NoticeText } from "@/components/school/notices/NoticeText";
import { AttachmentList, CategoryBadge } from "@/components/school/notices/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { publicSchoolRoutes } from "@/lib/auth/routes";
import { fetchPublicNotice, fetchPublicNotices, type PublicNotice, type PublicNoticeItem, type PublicNoticePage } from "@/lib/publicNotices";
import type { NoticeCategory } from "@/lib/school/noticeKinds";
import { cn } from "@/lib/utils";
import styles from "./NoticeBoard.module.css";

type Opened = { id: string; preview?: PublicNoticeItem };

// another part of the page (the hero's "latest notice" card) asks the board to open a notice
const OPEN_NOTICE_EVENT = "school-site:open-notice";
type OpenNoticeDetail = { notice: PublicNoticeItem };

/** A button anywhere on the homepage that opens a notice in the board's dialog. */
export function OpenNoticeButton({ notice, className, children }: { notice: PublicNoticeItem; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new CustomEvent<OpenNoticeDetail>(OPEN_NOTICE_EVENT, { detail: { notice } }))}
    >
      {children}
    </button>
  );
}

// the notices on the board besides the featured one
const ROWS = 3;

const CATEGORY_ICONS: Record<NoticeCategory, LucideIcon> = {
  GENERAL: Megaphone,
  EXAM: ClipboardList,
  HOLIDAY: CalendarDays,
  FEES: ReceiptText,
  EVENT: PartyPopper,
  URGENT: TriangleAlert,
};

/*
 * The homepage's notice board, as in the mockup: a megaphone and the heading, then on the left the
 * newest notices as rows (a date block whose day flips down, the category as a small label, the
 * title and the start of the text, and an arrow), and on the right one featured notice as a larger
 * card: the pinned (or urgent) one, else the newest, with an "Important" stamp when it is pinned
 * or urgent, a calendar and a clock. "Read more" and the rows open the notice in full in a dialog;
 * "View all notices" lists them all in another, a page at a time. The open notice is in the
 * address ("/?notice=<id>"), so it can be shared and old notice board links (sent here by the
 * middleware) open it. The first time the board comes into view the megaphone sounds, the rows
 * slide in, the days flip and the clock's hands run round (the CSS holds the timing).
 */
export function NoticeBoard({
  subdomain,
  first,
  heading,
  subtitle,
  headingId,
}: {
  subdomain: string;
  first: PublicNoticePage | null;
  heading: string;
  subtitle: string;
  headingId: string;
}) {
  const t = useTranslations("schoolHome.notices");
  const tCategory = useTranslations("school.notices.categories");
  const [items, setItems] = useState(first?.items ?? []);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [state, setState] = useState<"static" | "waiting" | "play">("static");
  const root = useRef<HTMLDivElement>(null);
  const totalPages = first?.meta.totalPages ?? 0;
  const total = first?.meta.total ?? 0;

  // the featured notice: the pinned one, else an urgent one, else the newest; the rows are the next newest
  const featured = items.find((n) => n.pinned) ?? items.find((n) => n.category === "URGENT") ?? items[0];
  const rows = items.filter((n) => n !== featured).slice(0, ROWS);

  // the board's own first showing
  useEffect(() => {
    const box = root.current;
    if (!box || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (box.getBoundingClientRect().bottom < 0) return;
    setState("waiting");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setState("play");
      },
      { threshold: 0.2 },
    );
    io.observe(box);
    return () => io.disconnect();
  }, []);

  // a notice named in the address opens on arrival
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("notice");
    if (id) setOpened({ id: id.slice(0, 64), preview: first?.items.find((n) => n.id === id) });
  }, [first]);

  const open = (notice: PublicNoticeItem) => {
    setOpened({ id: notice.id, preview: notice });
    history.replaceState(null, "", `/?${new URLSearchParams({ notice: notice.id })}`);
  };

  useEffect(() => {
    const onOpen = (e: Event) => open((e as CustomEvent<OpenNoticeDetail>).detail.notice);
    window.addEventListener(OPEN_NOTICE_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_NOTICE_EVENT, onOpen);
  }, []);

  const close = () => {
    setOpened(null);
    history.replaceState(null, "", publicSchoolRoutes.notices);
  };

  const showMore = async () => {
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const next = await fetchPublicNotices(subdomain, page + 1);
      // a notice published meanwhile shifts the pages: skip any already shown
      setItems((shown) => [...shown, ...next.items.filter((n) => !shown.some((s) => s.id === n.id))]);
      setPage(page + 1);
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const FeaturedIcon = featured ? CATEGORY_ICONS[featured.category] : Megaphone;
  const important = !!featured && (featured.pinned || featured.category === "URGENT");

  return (
    <div ref={root} className={styles.canvas} data-state={state}>
      <header className={styles.head}>
        <div className={styles.crest} aria-hidden>
          <i />
          <svg viewBox="0 0 124 96">
            <circle className={styles.wave} cx="56" cy="50" r="44" />
            <circle className={cn(styles.wave, styles.waveTwo)} cx="56" cy="50" r="44" />
            <g className={styles.horn}>
              <path d="M8 48 30 40 60 14Q66 10 68 17L80 68Q81 76 74 74L38 66 18 72Q11 74 9 67L5 57Q3 50 8 48Z" />
              <path d="M24 73 39 69 47 90Q49 95 43 96L37 97Q32 98 31 93Z" />
              <circle cx="76" cy="40" r="9" />
              <path d="M31 42 38 68" stroke="#fff" strokeWidth="4" />
            </g>
            <g className={styles.rays}>
              <path d="M87 26 99 10" />
              <path d="M93 42 117 33" />
              <path d="M94 60 112 71" />
            </g>
          </svg>
          <i />
        </div>
        <h2 id={headingId}>{heading}</h2>
        <p>{subtitle}</p>
        <u aria-hidden />
      </header>

      {!featured ? (
        <p className={styles.empty}>
          <Megaphone aria-hidden />
          {t("empty")}
        </p>
      ) : (
        <div className={cn(styles.main, rows.length === 0 && styles.solo)}>
          {rows.length > 0 && (
            <ul className={styles.list}>
              {rows.map((n, i) => (
                <li key={n.id} style={{ "--i": i } as CSSProperties}>
                  <NoticeCard notice={n} onOpen={() => open(n)} />
                </li>
              ))}
            </ul>
          )}

          <article className={styles.hero}>
            <svg className={styles.swoosh} viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden>
              <path className={styles.swooshGold} d="M0 180C160 150 290 90 400 0V70L150 180Z" />
              <path className={styles.swooshAccent} d="M55 180C200 150 320 95 400 30V180Z" />
            </svg>
            {important && (
              <p className={styles.imp}>
                <Megaphone aria-hidden />
                {t("important")}
              </p>
            )}
            <p className={styles.event}>
              <FeaturedIcon aria-hidden />
              {tCategory(featured.category)}
            </p>
            <h3>{featured.title}</h3>
            {featured.excerpt && <p className={styles.text}>{featured.excerpt}</p>}
            <button type="button" className={styles.read} onClick={() => open(featured)}>
              {t("readMore")}
              <span aria-hidden>
                <ArrowRight />
              </span>
            </button>
            <svg className={styles.cal} viewBox="0 0 180 190" aria-hidden>
              <g className={styles.calLine}>
                <path pathLength={1} d="M80 160H20Q6 160 6 146V34Q6 20 20 20H126Q140 20 140 34V74" />
                <path pathLength={1} d="M38 6V32M108 6V32" />
              </g>
              <path className={styles.calFill} d="M6 36Q6 20 20 20H126Q140 20 140 36V50H6Z" />
              <g className={styles.calFill}>
                {[26, 52, 78, 104].map((x) => (
                  <rect key={`a${x}`} x={x} y="66" width="17" height="15" rx="2" />
                ))}
                {[26, 52, 78].map((x) => (
                  <rect key={`b${x}`} x={x} y="90" width="17" height="15" rx="2" />
                ))}
                {[26, 52, 78].map((x) => (
                  <rect key={`c${x}`} x={x} y="114" width="17" height="15" rx="2" />
                ))}
              </g>
              <circle className={styles.clockFace} cx="128" cy="134" r="49" />
              <g className={styles.hands}>
                <path className={styles.min} d="M128 134V104" />
                <path className={styles.hour} d="M128 134V112" />
              </g>
            </svg>
          </article>
        </div>
      )}

      {total > 0 && (
        <div className={styles.all}>
          <i aria-hidden />
          <button type="button" onClick={() => setListOpen(true)}>
            {t("viewAll")}
            <span aria-hidden>
              <ArrowRight />
            </span>
          </button>
          <i aria-hidden />
        </div>
      )}

      {/* every notice, a page at a time; one opens on top of the list */}
      <Dialog open={listOpen} onOpenChange={setListOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="border-b pb-4 text-left">
            <DialogTitle className="text-xl leading-snug text-navy">{t("allTitle")}</DialogTitle>
            <DialogDescription className="sr-only">{heading}</DialogDescription>
          </DialogHeader>
          <ul className="-mt-2 divide-y divide-border/70">
            {items.map((n) => (
              <li key={n.id}>
                <NoticeRow notice={n} onOpen={() => open(n)} />
              </li>
            ))}
          </ul>
          {page < totalPages && (
            <div className="flex flex-col items-start gap-2">
              <Button variant="outline" onClick={showMore} disabled={loadingMore} className="border-brand/30 text-navy hover:bg-brand-soft hover:text-navy">
                <ChevronDown /> {loadingMore ? t("loading") : t("showMore")}
              </Button>
              {moreFailed && <p className="text-xs text-destructive">{t("loadFailed")}</p>}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <NoticeDialog subdomain={subdomain} opened={opened} onClose={close} />
    </div>
  );
}

const useDay = (iso: string) => {
  const format = useFormatter();
  return (opts: { day?: "numeric" | "2-digit"; month?: "short"; year?: "numeric" }) => format.dateTime(new Date(iso), { ...opts, timeZone: "Asia/Dhaka" });
};

/*
 * One notice on the board: a white rounded row with its date at the left (the month in gold, the
 * day big and flipping down, the year; a gold rule after it), the category as a pale gold label, the
 * title and the start of the text on one line each, and an arrow in a round tint at the right. The
 * whole row opens the notice.
 */
function NoticeCard({ notice: n, onOpen }: { notice: PublicNoticeItem; onOpen: () => void }) {
  const t = useTranslations("schoolHome.notices");
  const tCategory = useTranslations("school.notices.categories");
  const day = useDay(n.publishAt);
  const Icon = CATEGORY_ICONS[n.category];

  return (
    <button type="button" className={styles.row} onClick={onOpen}>
      <time dateTime={n.publishAt}>
        <span>{day({ month: "short" })}</span>
        <b>{day({ day: "2-digit" })}</b>
        <span>{day({ year: "numeric" })}</span>
      </time>
      <span className={styles.tag}>
        <Icon aria-hidden />
        {tCategory(n.category)}
      </span>
      <strong>{n.title}</strong>
      {n.excerpt && <span className={styles.desc}>{n.excerpt}</span>}
      {(n.pinned || n.attachmentCount > 0) && (
        <span className="sr-only">
          {n.pinned && t("pinned")} {n.attachmentCount > 0 && t("files", { count: n.attachmentCount })}
        </span>
      )}
      <span className={styles.go} aria-hidden>
        <ChevronRight />
      </span>
    </button>
  );
}

/* One notice in the "View all notices" list: the date, the title and what it is. */
function NoticeRow({ notice: n, onOpen }: { notice: PublicNoticeItem; onOpen: () => void }) {
  const t = useTranslations("schoolHome.notices");
  const day = useDay(n.publishAt);

  return (
    // a dated line of the notice book: the day large in the margin, the title, then what it is
    <button
      type="button"
      onClick={onOpen}
      className="group grid w-full grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-4 rounded-[6px] px-1 py-3.5 text-left transition-colors hover:bg-brand-soft/60 focus-visible:bg-brand-soft focus-visible:outline-none sm:px-2"
    >
      <time dateTime={n.publishAt} className="flex flex-col border-r border-border/70 pr-3 sm:pr-5">
        <span className="text-[1.75rem] leading-none font-normal text-navy tabular-nums">{day({ day: "numeric" })}</span>
        <span className="mt-1 text-xs text-muted-foreground tabular-nums">
          {day({ month: "short" })} {day({ year: "numeric" })}
        </span>
      </time>
      {/* spans, not a heading and divs: a button may only hold phrasing content */}
      <span className="block min-w-0 space-y-1.5">
        <span className="block text-base leading-snug font-semibold text-pretty group-hover:underline group-hover:underline-offset-4">{n.title}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <CategoryBadge category={n.category} />
          {n.pinned && (
            <span className="inline-flex items-center gap-1">
              <Pin className="size-3.5" /> {t("pinned")}
            </span>
          )}
          {n.attachmentCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <Paperclip className="size-3.5" /> {t("files", { count: n.attachmentCount })}
            </span>
          )}
        </span>
      </span>
      <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

/* One notice in full. What the list already knows shows at once; the text and files load. */
function NoticeDialog({ subdomain, opened, onClose }: { subdomain: string; opened: Opened | null; onClose: () => void }) {
  const t = useTranslations("schoolHome.notices");
  const format = useFormatter();
  const [notice, setNotice] = useState<PublicNotice | null>(null);
  const [failed, setFailed] = useState(false);
  const id = opened?.id;

  useEffect(() => {
    if (!id) return;
    let current = true;
    setNotice(null);
    setFailed(false);
    fetchPublicNotice(subdomain, id)
      .then((n) => current && setNotice(n))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [subdomain, id]);

  const head = notice ?? opened?.preview;
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "long", timeZone: "Asia/Dhaka" });

  return (
    <Dialog open={!!opened} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="space-y-2 border-b pb-4 text-left">
          {head && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <CategoryBadge category={head.category} />
              {head.pinned && (
                <span className="inline-flex items-center gap-1">
                  <Pin className="size-3.5" /> {t("pinned")}
                </span>
              )}
            </div>
          )}
          <DialogTitle className="text-xl leading-snug text-navy">
            {/* a span, not Skeleton's div: the title is a heading */}
            {head ? head.title : failed ? t("notFound") : <span className="block h-6 w-2/3 animate-pulse rounded-[6px] bg-muted" />}
          </DialogTitle>
          {head ? (
            <DialogDescription>
              <time dateTime={head.publishAt}>{t("posted", { date: when(head.publishAt) })}</time>
              {head.expiresAt && ` · ${t("until", { date: when(head.expiresAt) })}`}
            </DialogDescription>
          ) : (
            <DialogDescription className="sr-only">{t("title")}</DialogDescription>
          )}
        </DialogHeader>

        {notice ? (
          <div className="space-y-5">
            <NoticeText body={notice.body} className="text-[17px]" />
            <AttachmentList attachments={notice.attachments} />
          </div>
        ) : failed ? (
          <p className="text-sm text-muted-foreground">{t("notFoundHint")}</p>
        ) : (
          <div className="space-y-2.5">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
