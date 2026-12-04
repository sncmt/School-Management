"use client";

import { CalendarPlus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bangladeshDay } from "@/lib/dates";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { useMoney } from "@/lib/school/finance";
import { monthOf, usePayrollRuns, usePrepareSalary } from "@/lib/school/payroll";
import { cn } from "@/lib/utils";
import { ListState } from "../finance/shared";
import { RunSheet } from "./RunSheet";

/** A month's salary: pick the month; prepare it once, then edit, finalize and pay. */
export function SalaryTab({ canManage, canPay }: { canManage: boolean; canPay: boolean }) {
  const t = useTranslations("school.payroll.salary");
  const format = useFormatter();
  const money = useMoney();
  const describeError = useErrorMessage();
  const runs = usePayrollRuns("SALARY");
  const prepare = usePrepareSalary();
  const [month, setMonth] = useState(() => monthOf(bangladeshDay(new Date().toISOString())));
  const run = runs.data?.find((r) => r.month === month);
  const label = (m: string) => format.dateTime(new Date(`${m}-01T00:00:00Z`), { month: "long", year: "numeric", timeZone: "UTC" });

  const prepareMonth = () =>
    prepare.mutate(month, {
      onSuccess: (d) => toast.success(t("prepared", { month: label(month), count: d.totals.employees })),
      onError: (e) => toast.error(describeError(e)),
    });

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="salary-month">{t("month")}</Label>
          <Input id="salary-month" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="w-44" />
        </div>
        {/* the latest months prepared, one click away */}
        <div className="flex flex-wrap gap-1.5 pb-1">
          {(runs.data ?? []).slice(0, 6).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setMonth(r.month)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                r.month === month ? "border-primary bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {label(r.month)}
              {r.status === "FINAL" && Number(r.totals.due) > 0 && <span className="ml-1 text-rose-600">· {money(r.totals.due)}</span>}
            </button>
          ))}
        </div>
      </div>

      <ListState isPending={runs.isPending} error={runs.error} onRetry={() => runs.refetch()} empty={null}>
        {run ? (
          <RunSheet key={run.id} runId={run.id} canManage={canManage} canPay={canPay} />
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-12 text-center">
            <Badge variant="outline">{label(month)}</Badge>
            <p className="max-w-md text-sm text-muted-foreground">{t(canManage ? "notPrepared" : "notPreparedView")}</p>
            {canManage && (
              <Button onClick={prepareMonth} disabled={prepare.isPending}>
                <CalendarPlus /> {prepare.isPending ? t("preparing") : t("prepare", { month: label(month) })}
              </Button>
            )}
          </div>
        )}
      </ListState>
    </div>
  );
}
