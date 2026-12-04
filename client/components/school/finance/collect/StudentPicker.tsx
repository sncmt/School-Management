"use client";

import { ChevronRight, Search, Users, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toAsciiDigits } from "@/lib/i18n/digits";
import { useLocalizedName } from "@/lib/i18n/names";
import { currentYearOf, useAcademicYears } from "@/lib/school/academicYears";
import { classesOfTrack, useClasses } from "@/lib/school/classes";
import { useInstitutionTracks } from "@/lib/school/tracks";
import { useYearLabel } from "@/components/school/years/TrackSwitch";
import { useStudents } from "@/lib/school/students";
import { cn } from "@/lib/utils";

const ALL = "all";
// a filter that narrows the list: tinted in the accent, so it shows what is chosen
const CHOSEN = "border-navy/45 bg-brand-soft font-semibold text-navy";

/*
 * Find a student by name or admission number, or by class and section in a year: the three
 * filters (year, class, section) are always shown, the section waiting until a class is chosen.
 * The year starts at the current one; a name search alone looks at every year (so students who
 * left can still pay old dues) unless another year is chosen. The students come as a table of
 * name, class, section and roll; a row opens the student's payment.
 */
export function StudentPicker({ onPick }: { onPick: (studentId: string) => void }) {
  const t = useTranslations("school.finance.collect.picker");
  const format = useFormatter();
  const name = useLocalizedName();
  const classes = useClasses();
  const years = useAcademicYears();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState<string>(ALL);
  const [sectionId, setSectionId] = useState<string>(ALL);
  const [chosenYear, setChosenYear] = useState<string | undefined>();

  const yearList = years.data ?? [];
  const { main } = useInstitutionTracks();
  const yearLabel = useYearLabel();
  // nothing chosen: the current year (each class in the current year of its own track)
  const currentYearId = currentYearOf(yearList, main)?.id ?? currentYearOf(yearList)?.id;
  const yearId = chosenYear ?? currentYearId;
  const chosen = chosenYear ? yearList.find((y) => y.id === chosenYear) : undefined;
  // a chosen year lists only its own track's classes (school or college)
  const classList = classesOfTrack(classes.data?.items, chosen?.track);
  const schoolClass = classList.find((c) => c.id === classId);
  // a class without sections of its own has one hidden section: nothing to choose
  const sections = schoolClass?.sections.filter((s) => !s.isDefault) ?? [];

  // wait for a pause in typing before searching
  useEffect(() => {
    const timer = setTimeout(() => setSearch(toAsciiDigits(text.trim())), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const byPlace = classId !== ALL;
  const otherYear = !!chosen && !chosen.isCurrent;
  const active = search.length > 0 || byPlace || otherYear;
  const students = useStudents({
    page: 1,
    limit: 50,
    ...(search ? { search } : {}),
    ...(byPlace ? { classId } : {}),
    ...(byPlace && sectionId !== ALL ? { sectionId } : {}),
    // the year narrows a class search, or any search once a year other than the current one is chosen
    // (no year chosen: the server takes the class's own track's current year)
    ...(chosen && (byPlace || otherYear) ? { academicYearId: chosen.id } : {}),
    sortBy: "admissionNo",
    sortOrder: "asc",
  });
  const items = students.data?.items ?? [];
  const total = students.data?.meta.total ?? 0;

  const clear = () => {
    setText("");
    setSearch("");
    setClassId(ALL);
    setSectionId(ALL);
    setChosenYear(undefined);
  };

  return (
    <div>
      {/* the three filters, then the search */}
      <div className="grid grid-cols-2 items-end gap-2.5 border-b px-4 pb-4 sm:grid-cols-3 sm:px-5 lg:grid-cols-[repeat(3,minmax(0,11rem))_minmax(14rem,1fr)] [&_[data-slot=select-field]]:gap-2">
        <div className="col-span-2 sm:col-span-1">
          <Select
            // "" until the years have loaded, so the select is controlled from the start
            value={yearId ?? ""}
            onValueChange={(v) => {
              setChosenYear(v);
              // a class of the other track has no place in this year
              const next = yearList.find((y) => y.id === v);
              if (next && classId !== ALL && !classesOfTrack(classes.data?.items, next.track).some((c) => c.id === classId)) {
                setClassId(ALL);
                setSectionId(ALL);
              }
            }}
          >
            <SelectTrigger className={cn("w-full data-[size=default]:h-10.5", otherYear && CHOSEN)} label={t("year")} required>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearList.map((y) => (
                <SelectItem key={y.id} value={y.id}>
                  {y.isCurrent ? t("currentYear", { name: yearLabel(y) }) : yearLabel(y)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Select
            value={classId}
            onValueChange={(v) => {
              setClassId(v);
              // the old section belongs to another class
              setSectionId(ALL);
            }}
          >
            <SelectTrigger className={cn("w-full data-[size=default]:h-10.5", byPlace && CHOSEN)} label={t("class")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("allClasses")}</SelectItem>
              {classList.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          {/* always here; it waits for a class, and a class without sections has none to choose */}
          <Select value={sectionId} onValueChange={setSectionId} disabled={sections.length === 0}>
            <SelectTrigger className={cn("w-full data-[size=default]:h-10.5", sectionId !== ALL && CHOSEN)} label={t("section")}>
              {sections.length === 0 ? <span className="text-muted-foreground">{byPlace ? t("noSections") : t("classFirst")}</span> : <SelectValue />}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("allSections")}</SelectItem>
              {sections.map((sec) => (
                <SelectItem key={sec.id} value={sec.id}>
                  {sec.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-2 flex flex-col gap-2 sm:col-span-3 lg:col-span-1">
          <Label htmlFor="collect-search">
            {t("search")}
          </Label>
          <div className="relative">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="collect-search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("typeToSearch")}
              autoFocus
              className={cn(
                "h-10.5 w-full rounded-md border bg-card pr-3 pl-9 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                search && CHOSEN,
              )}
            />
          </div>
        </div>
      </div>

      {!active ? (
        // before a class or a name: what to do
        <div className="flex items-center gap-3.5 px-4 py-7 text-[14.5px] leading-relaxed text-muted-foreground sm:px-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-navy">
            <Users className="size-5" />
          </span>
          {t("hint")}
        </div>
      ) : students.isPending ? (
        <div className="space-y-2 p-4 sm:p-5">
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
        </div>
      ) : items.length === 0 ? (
        <p className="px-4 py-7 text-sm text-muted-foreground sm:px-5">{t("none")}</p>
      ) : (
        <>
          <div className="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground sm:px-5">
            <span>
              <b className="text-foreground tabular-nums">{format.number(total)}</b> {t("students", { count: total })}
              {schoolClass && ` · ${schoolClass.name}`}
            </span>
            <Button variant="ghost" size="sm" className="ml-auto h-8 font-semibold text-navy" onClick={clear}>
              <X /> {t("clear")}
            </Button>
          </div>
          <Table className={cn(students.isFetching && "opacity-60")}>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4 sm:pl-5">{t("columns.student")}</TableHead>
                <TableHead>{t("columns.class")}</TableHead>
                <TableHead className="max-sm:hidden">{t("columns.section")}</TableHead>
                <TableHead>{t("columns.roll")}</TableHead>
                <TableHead className="max-sm:hidden">
                  <span className="sr-only">{t("collect")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((s) => {
                const e = s.enrollment;
                return (
                  <TableRow key={s.id} onClick={() => onPick(s.id)} className="group cursor-pointer hover:bg-brand-soft/70">
                    <TableCell className="pl-4 sm:pl-5">
                      <span className="flex min-w-0 items-center gap-3">
                        {s.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element -- signed links to private storage
                          <img src={s.photo} alt="" className="size-10 shrink-0 rounded-full object-cover" />
                        ) : (
                          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-navy">{name(s).slice(0, 1)}</span>
                        )}
                        {/* the name is the row's way in, for the keyboard too */}
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            onPick(s.id);
                          }}
                          className="min-w-0 truncate text-left text-base font-semibold outline-none hover:underline focus-visible:underline"
                        >
                          {name(s)}
                        </button>
                      </span>
                    </TableCell>
                    <TableCell className="font-semibold">{e?.class.name ?? "—"}</TableCell>
                    <TableCell className="max-sm:hidden">
                      {e && !e.section.isDefault ? (
                        <span className="inline-flex min-w-8 justify-center rounded-full border bg-muted/60 px-2.5 py-0.5 text-sm">{e.section.name}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {e?.rollNumber ? (
                        <span className="inline-grid h-8 min-w-10 place-items-center rounded-lg bg-navy px-2 text-[15px] font-bold text-primary-foreground tabular-nums">
                          {/^d+$/.test(e.rollNumber) ? format.number(Number(e.rollNumber), { useGrouping: false }) : e.rollNumber}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="pr-4 text-right max-sm:hidden sm:pr-5">
                      <span
                        aria-hidden
                        className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-navy/35 px-3 text-sm font-semibold whitespace-nowrap text-navy transition-colors group-hover:border-navy group-hover:bg-navy group-hover:text-primary-foreground"
                      >
                        {t("collect")}
                        <ChevronRight className="size-4" />
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {/* a long class: only the first ones are listed */}
          {total > items.length && <p className="border-t px-4 py-3 text-[13px] text-muted-foreground sm:px-5">{t("more", { shown: items.length })}</p>}
        </>
      )}
    </div>
  );
}
