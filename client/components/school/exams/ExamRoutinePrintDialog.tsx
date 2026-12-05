"use client";

import { Printer } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { createPortal } from "react-dom";
import { SignatureImage } from "@/components/school/SignatureImage";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocalizedName } from "@/lib/i18n/names";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import type { AcademicTrack } from "@/lib/school/academicYears";
import { useExamRoutine, type ExamRoutine, type RoutineSubject } from "@/lib/school/exams";
import { useTimeLabel } from "@/lib/school/routine";
import { cn } from "@/lib/utils";

export type RoutinePrintTarget = {
  examId: string;
  classId: string;
  className: string;
  // the exam's name in this class (the class's own, else the exam's)
  examName: { nameEn: string | null; nameBn: string | null };
  yearName: string;
  track: AcademicTrack;
};

// who signs at the foot: a school's head teacher or a college's principal, by default
const SIGNERS = ["HEAD_TEACHER", "PRINCIPAL"] as const;
type Signer = (typeof SIGNERS)[number];
const signerKey = (track: AcademicTrack) => `exam-routine-signer:${track}`;

/* The one last chosen on this browser, else the track's usual one. */
const savedSigner = (track: AcademicTrack): Signer => {
  const usual = track === "COLLEGE" ? "PRINCIPAL" : "HEAD_TEACHER";
  try {
    const v = window.localStorage.getItem(signerKey(track));
    return (SIGNERS as readonly string[]).includes(v ?? "") ? (v as Signer) : usual;
  } catch {
    return usual;
  }
};

/** A class's exam routine on one A4 sheet: previewed here, printed (or saved as PDF) with the browser. */
export function ExamRoutinePrintDialog({ target, onClose }: { target: RoutinePrintTarget | null; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[min(820px,95vw)]">
        {target && <Preview target={target} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function Preview({ target, onClose }: { target: RoutinePrintTarget; onClose: () => void }) {
  const t = useTranslations("school.exams.routinePrint");
  const tCommon = useTranslations("common");
  const describeError = useErrorMessage();
  const { data, isPending, error } = useExamRoutine({ examId: target.examId, classId: target.classId });
  const [signer, setSigner] = useState<Signer>(() => savedSigner(target.track));
  const choose = (next: Signer) => {
    setSigner(next);
    try {
      window.localStorage.setItem(signerKey(target.track), next);
    } catch {
      // private window or storage off: it just isn't remembered
    }
  };
  const ready = !!data && data.subjects.length > 0;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("dialogTitle", { class: target.className })}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>
      {isPending ? (
        <Skeleton className="h-80" />
      ) : error ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{describeError(error)}</p>
      ) : !ready ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t("signer")}>
            <span className="mr-1 text-sm text-muted-foreground">{t("signer")}</span>
            {SIGNERS.map((s) => (
              <Button key={s} type="button" size="sm" variant={signer === s ? "default" : "outline"} aria-pressed={signer === s} onClick={() => choose(s)}>
                {t(`signers.${s}`)}
              </Button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-md bg-muted/40 p-3">
            <div className="mx-auto w-[190mm] bg-white p-[6mm]">
              <RoutineSheet routine={data} target={target} signer={signer} />
            </div>
          </div>
        </div>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {tCommon("close")}
        </Button>
        <Button onClick={() => window.print()} disabled={!ready}>
          <Printer /> {t("print")}
        </Button>
      </DialogFooter>
      {/* the printed copy sits under <body>, so the dialog's positioning doesn't move it */}
      {ready &&
        createPortal(
          <div className="print-area hidden bg-white print:block">
            <RoutineSheet routine={data} target={target} signer={signer} />
          </div>,
          document.body,
        )}
    </>
  );
}

/* As tall as the printed A4 page (277mm inside its margins): the rows share the height, the signature stands at the foot. */
function RoutineSheet({ routine, target, signer }: { routine: ExamRoutine; target: RoutinePrintTarget; signer: Signer }) {
  const t = useTranslations("school.exams.routinePrint");
  const name = useLocalizedName();
  const format = useFormatter();
  const locale = useLocale();
  const time = useTimeLabel();
  const { school, subjects } = routine;
  const signedBy = routine.signers?.[signer];

  const utc = (d: string) => new Date(`${d}T00:00:00Z`);
  // day/month/year (01/01/2026), in the language's own digits
  const numericDate = new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
  const weekday = (d: string) => format.dateTime(utc(d), { weekday: "long", timeZone: "UTC" });
  const hasTimes = subjects.some((s) => s.startTime);
  // subjects sat on the same day (e.g. one per group) share the day's cells
  const days: { date: string; papers: RoutineSubject[] }[] = [];
  for (const s of subjects) {
    const last = days[days.length - 1];
    if (last?.date === s.date) last.papers.push(s);
    else days.push({ date: s.date, papers: [s] });
  }
  // what the heading and signature leave for the rows; a long routine keeps the rows' natural height
  const rowHeight = `${Math.min(20, 170 / subjects.length)}mm`;
  const cell = "border border-neutral-500 px-2.5 py-1.5 text-center align-middle";

  return (
    <section className="flex min-h-[272mm] flex-col text-[13px] leading-snug text-neutral-900">
      <header className="flex items-center gap-3 border-b-2 border-neutral-700 pb-2.5">
        {school?.logo && (
          // eslint-disable-next-line @next/next/no-img-element -- signed links to private storage
          <img src={school.logo} alt="" className="size-16 object-contain" />
        )}
        <div className="min-w-0 flex-1 text-center">
          <div className="text-xl font-bold">{school ? name(school) : ""}</div>
          {school?.address && <div className="text-[12px] text-neutral-600">{school.address}</div>}
          <div className="mt-1 text-[15px] font-semibold">
            {name(target.examName)} · {target.yearName}
          </div>
        </div>
        {/* balances the logo, so the heading stays centred */}
        {school?.logo && <span className="size-16" />}
      </header>

      <div className="mt-3 flex items-baseline justify-between gap-4">
        <h2 className="text-[16px] font-bold">{t("title")}</h2>
        <div className="font-semibold">{t("class", { class: target.className })}</div>
      </div>

      <table className="mt-2 w-full border-collapse">
        <thead className="bg-neutral-100">
          <tr>
            <th className={cell}>{t("date")}</th>
            <th className={cell}>{t("day")}</th>
            <th className={cell}>{t("subject")}</th>
            {hasTimes && <th className={cell}>{t("time")}</th>}
          </tr>
        </thead>
        <tbody>
          {days.map(({ date, papers }) =>
            papers.map((s, i) => (
              <tr key={s.id} className="break-inside-avoid" style={{ height: rowHeight }}>
                {i === 0 && (
                  <>
                    <td className={cn(cell, "font-medium whitespace-nowrap tabular-nums")} rowSpan={papers.length}>
                      {numericDate.format(utc(date))}
                    </td>
                    <td className={cn(cell, "whitespace-nowrap")} rowSpan={papers.length}>
                      {weekday(date)}
                    </td>
                  </>
                )}
                <td className={cell}>
                  <span className="font-medium">{name(s.classSubject.subject)}</span>
                  {s.classSubject.group && <span className="text-neutral-600"> ({name(s.classSubject.group)})</span>}
                </td>
                {hasTimes && <td className={cn(cell, "whitespace-nowrap tabular-nums")}>{s.startTime ? `${time(s.startTime)} – ${time(s.endTime)}` : "—"}</td>}
              </tr>
            )),
          )}
        </tbody>
      </table>

      <footer className="mt-auto flex break-inside-avoid justify-end pt-[22mm]">
        <div className="relative min-w-[55mm] border-t border-neutral-700 pt-1 text-center font-medium">
          <SignatureImage src={signedBy?.signature} className="h-[14mm]" />
          {signedBy && <div className="font-semibold">{name(signedBy)}</div>}
          <div>{t(`signers.${signer}`)}</div>
          {school && <div className="mx-auto max-w-[75mm] text-[12px] font-normal">{name(school)}</div>}
        </div>
      </footer>
    </section>
  );
}
