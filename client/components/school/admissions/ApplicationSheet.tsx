"use client";

import { Phone, Printer } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useSchoolMe } from "@/lib/auth/hooks";
import { useLocalizedName } from "@/lib/i18n/names";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { type Application, APPLICATION_STATUSES, type ApplicationStatus, useSetApplicationStatus } from "@/lib/school/admissions";
import { localPhone } from "@/lib/school/students";
import { PrintLayer } from "../payroll/PayrollPrint";
import { ageOf, useDay } from "./shared";

/* One application at the side: its status, everything filled in, a call to the guardian and printing. */
export function ApplicationSheet({ application, onChange }: { application: Application | null; onChange: (next: Application | null) => void }) {
  const t = useTranslations("school.admissions");
  const day = useDay();
  const me = useSchoolMe();
  const name = useLocalizedName();
  const describeError = useErrorMessage();
  const setStatus = useSetApplicationStatus();
  const [printing, setPrinting] = useState(false);
  const stopPrinting = useCallback(() => setPrinting(false), []);

  const choose = (status: ApplicationStatus) => {
    if (!application || status === application.status) return;
    setStatus.mutate(
      { id: application.id, status },
      { onSuccess: onChange, onError: (error) => toast.error(describeError(error)) },
    );
  };

  const subtitle = application && t("subtitle", { class: application.className, year: application.year, date: day(application.createdAt) });

  return (
    <Sheet open={!!application} onOpenChange={(open) => !open && onChange(null)}>
      <SheetContent className="w-full gap-0 sm:max-w-[480px]">
        {application && (
          <>
            <SheetHeader className="border-b border-border/60 px-5 py-4 pr-12">
              <SheetTitle className="text-xl font-bold text-navy">{application.nameEn}</SheetTitle>
              <SheetDescription>{subtitle}</SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              <section>
                <h3 className="mb-2 font-bold text-navy">{t("statusTitle")}</h3>
                <div role="group" className="flex flex-wrap gap-2">
                  {APPLICATION_STATUSES.map((s) => (
                    <Button
                      key={s}
                      size="sm"
                      variant={application.status === s ? "default" : "outline"}
                      aria-pressed={application.status === s}
                      disabled={setStatus.isPending}
                      onClick={() => choose(s)}
                    >
                      {t(`status.${s}`)}
                    </Button>
                  ))}
                </div>
              </section>
              <Details application={application} />
            </div>

            <div className="flex flex-wrap gap-2 border-t border-border/60 px-5 py-3">
              <Button asChild>
                <a href={`tel:${application.guardianPhone}`}>
                  <Phone /> {t("call")}
                </a>
              </Button>
              <Button variant="outline" onClick={() => setPrinting(true)}>
                <Printer /> {t("print")}
              </Button>
            </div>

            {printing && (
              <PrintLayer onDone={stopPrinting}>
                <div className="space-y-4 text-black">
                  <header className="border-b border-neutral-400 pb-2 text-center">
                    <div className="text-lg font-bold">{me ? name(me.school) : ""}</div>
                    <div className="font-semibold">{t("printTitle")}</div>
                    <div className="text-sm">
                      {application.nameEn} · {subtitle}
                    </div>
                  </header>
                  <Details application={application} />
                </div>
              </PrintLayer>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* What was filled in: the student, then the parents. Blank answers show a dash. */
function Details({ application: a }: { application: Application }) {
  const t = useTranslations("school.admissions");
  const tGender = useTranslations("genders");
  const tReligion = useTranslations("religions");
  const format = useFormatter();
  const born = format.dateTime(new Date(a.dateOfBirth), { dateStyle: "medium", timeZone: "UTC" });

  const groups = [
    {
      title: t("student"),
      rows: [
        ["nameBn", a.nameBn],
        ["dateOfBirth", t("born", { date: born, age: ageOf(a.dateOfBirth) })],
        ["gender", tGender(a.gender)],
        ["religion", a.religion && tReligion(a.religion)],
        ["birthRegNo", a.birthRegNo],
        ["previousSchool", a.previousSchool],
      ],
    },
    {
      title: t("family"),
      rows: [
        ["father", a.fatherName],
        ["mother", a.motherName],
        ["mobile", localPhone(a.guardianPhone)],
        ["email", a.email],
        ["address", a.address],
      ],
    },
  ] as const;

  return (
    <>
      {groups.map((group) => (
        <section key={group.title}>
          <h3 className="mb-2 font-bold text-navy">{group.title}</h3>
          <dl className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5">
            {group.rows.map(([field, value]) => (
              <div key={field} className="contents">
                <dt className="text-muted-foreground">{t(`fields.${field}`)}</dt>
                <dd className="break-words">{value || "—"}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  );
}
