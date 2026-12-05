"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { ApplicationStatus } from "@/lib/school/admissions";
import { todayKey } from "@/lib/school/homework";
import { cn } from "@/lib/utils";

const PILL: Record<ApplicationStatus, string> = {
  NEW: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  CONTACTED: "bg-navy-soft text-navy",
  ADMITTED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
  REJECTED: "bg-muted text-muted-foreground",
};

export function StatusPill({ status }: { status: ApplicationStatus }) {
  const t = useTranslations("school.admissions");
  return <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap", PILL[status])}>{t(`status.${status}`)}</span>;
}

/* The Bangladesh calendar day of a moment: "5 Dec 2026". */
export const useDay = () => {
  const format = useFormatter();
  return (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeZone: "Asia/Dhaka" });
};

/* Whole years old today. */
export const ageOf = (dateOfBirth: string) => {
  const born = dateOfBirth.slice(0, 10);
  const today = todayKey();
  const years = Number(today.slice(0, 4)) - Number(born.slice(0, 4));
  return today.slice(5) < born.slice(5) ? years - 1 : years;
};
