"use client";

import { Search, UserPlus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { TablePagination } from "@/components/data/TablePagination";
import { PageHero } from "@/components/layout/PageHero";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSchoolMe } from "@/lib/auth/hooks";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { type Application, APPLICATION_STATUSES, type ApplicationStatus, useApplications } from "@/lib/school/admissions";
import { useClasses } from "@/lib/school/classes";
import { localPhone } from "@/lib/school/students";
import { cn } from "@/lib/utils";
import { ApplicationSheet } from "./ApplicationSheet";
import { ageOf, StatusPill, useDay } from "./shared";

const ALL = "ALL";
const LIMIT = 20;

/*
 * Who applied from the school's public admission form, newest first (the super admin only): a tab
 * per status with its count, search, class and year; a row opens the whole application.
 */
export function AdmissionsPage() {
  const t = useTranslations("school.admissions");
  const me = useSchoolMe();
  const format = useFormatter();
  const day = useDay();
  const describeError = useErrorMessage();
  const [status, setStatus] = useState<ApplicationStatus | typeof ALL>(ALL);
  const [classId, setClassId] = useState(ALL);
  const [year, setYear] = useState(ALL);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Application | null>(null);

  // a new filter starts at the first page
  const [filtered, setFiltered] = useState(search);
  if (filtered !== search) {
    setFiltered(search);
    setPage(1);
  }
  const filter = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPage(1);
  };

  const allowed = !!me?.isSuperAdmin;
  const classes = useClasses().data?.items ?? [];
  const { data, isPending, isError, isFetching, error, refetch } = useApplications(
    {
      page,
      limit: LIMIT,
      ...(status !== ALL ? { status } : {}),
      ...(classId !== ALL ? { classId } : {}),
      ...(year !== ALL ? { year } : {}),
      ...(search ? { search } : {}),
    },
    allowed,
  );

  if (me && !me.isSuperAdmin) {
    return <p className="py-12 text-center text-sm text-muted-foreground">{t("superAdminOnly")}</p>;
  }

  const items = data?.items ?? [];
  const everyStatus = data ? APPLICATION_STATUSES.reduce((sum, s) => sum + data.counts[s], 0) : undefined;
  const filtering = status !== ALL || classId !== ALL || year !== ALL || !!search;

  return (
    <div className="flex flex-col gap-2 md:min-h-[calc(100svh-6.25rem)]">
      <PageHero title={t("title")} description={t("description")} />

      <Tabs
        value={status}
        onValueChange={(v) => {
          setStatus(v as ApplicationStatus | typeof ALL);
          setPage(1);
        }}
      >
        <TabsList variant="strip">
          {([ALL, ...APPLICATION_STATUSES] as const).map((s) => (
            <TabsTrigger key={s} value={s}>
              {s === ALL ? t("all") : t(`status.${s}`)}
              {data && (
                <span className="rounded-full bg-muted px-1.5 text-xs font-semibold text-muted-foreground tabular-nums">
                  {format.number(s === ALL ? everyStatus! : data.counts[s])}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Card className="flex-1 gap-0 overflow-hidden border-border/60 py-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-border/60 bg-muted/40 px-4 py-3 sm:px-5">
          <div className="relative w-full sm:max-w-sm sm:flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="h-10 bg-card pl-9"
            />
          </div>
          {classes.length > 0 && (
            <Select value={classId} onValueChange={filter(setClassId)}>
              <SelectTrigger className="bg-card max-sm:flex-1" aria-label={t("columns.class")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("allClasses")}</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={year} onValueChange={filter(setYear)}>
            <SelectTrigger className="bg-card max-sm:flex-1" aria-label={t("year")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("allYears")}</SelectItem>
              {data?.years.map((y) => (
                <SelectItem key={y} value={y}>
                  {t("admissionYear", { year: y })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isPending ? (
          <Skeleton className="m-4 h-40" />
        ) : isError ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <p>{describeError(error)}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              {t("tryAgain")}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <UserPlus className="size-5" />
            </span>
            <p className="font-medium">{filtering ? t("emptyFiltered") : t("empty")}</p>
            {!filtering && <p className="max-w-md text-sm text-muted-foreground">{t("emptyHint")}</p>}
          </div>
        ) : (
          <div aria-busy={isFetching} className={cn("transition-opacity", isFetching && "opacity-60")}>
            <div className="max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    {(["applicant", "class", "guardian", "mobile", "age", "applied", "status"] as const).map((column) => (
                      <TableHead key={column} className="first:pl-5 last:pr-5">
                        {t(`columns.${column}`)}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((a) => (
                    <TableRow key={a.id} className="cursor-pointer" onClick={() => setOpen(a)}>
                      <TableCell className="py-3 pl-5">
                        {/* the keyboard's way in; the whole row is the mouse's */}
                        <button type="button" className="text-left font-semibold hover:underline">
                          {a.nameEn}
                        </button>
                        {a.nameBn && <div className="text-xs text-muted-foreground">{a.nameBn}</div>}
                      </TableCell>
                      <TableCell>{a.className}</TableCell>
                      <TableCell>{a.fatherName}</TableCell>
                      <TableCell className="tabular-nums">{localPhone(a.guardianPhone)}</TableCell>
                      <TableCell className="tabular-nums">{format.number(ageOf(a.dateOfBirth))}</TableCell>
                      <TableCell className="whitespace-nowrap">{day(a.createdAt)}</TableCell>
                      <TableCell className="pr-5">
                        <StatusPill status={a.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* a phone: a card per application */}
            <ul className="divide-y divide-border/60 md:hidden">
              {items.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => setOpen(a)} className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left">
                    <span className="min-w-0">
                      <span className="block font-semibold">{a.nameEn}</span>
                      <span className="block text-sm text-muted-foreground">
                        {a.className} · {day(a.createdAt)}
                      </span>
                      <span className="block text-sm text-muted-foreground tabular-nums">{localPhone(a.guardianPhone)}</span>
                    </span>
                    <StatusPill status={a.status} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {data && data.meta.total > 0 && (
          <div className="mt-auto border-t border-border/60 px-4 py-3 sm:px-5">
            <TablePagination
              page={data.meta.page}
              limit={data.meta.limit}
              total={data.meta.total}
              totalPages={Math.max(1, Math.ceil(data.meta.total / data.meta.limit))}
              onPageChange={setPage}
              disabled={isFetching}
            />
          </div>
        )}
      </Card>

      <ApplicationSheet application={open} onChange={setOpen} />
    </div>
  );
}
