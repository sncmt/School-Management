"use client";

import { Ban, Banknote, MoreHorizontal, Printer } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCanReverseMoney } from "@/lib/auth/hooks";
import { useLocalizedName } from "@/lib/i18n/names";
import { useMoney } from "@/lib/school/finance";
import { usePayslip, useSalaryPayments, type PaymentRow } from "@/lib/school/payroll";
import { cn } from "@/lib/utils";
import { Pager } from "../finance/collect/PaymentsTab";
import { ListState } from "../finance/shared";
import { DayRange, thisMonth } from "../finance/money/DayRange";
import { Tile } from "../finance/money/LedgerTab";
import { CancelPaymentDialog } from "./PayrollDialogs";
import { PayslipView, PrintLayer, useRunTitle } from "./PayrollPrint";

const LIMIT = 30;

/** Salary and bonus payments by date, with their vouchers; the super admin can cancel one. */
export function PaymentsTab() {
  const t = useTranslations("school.payroll.payments");
  const tMethod = useTranslations("school.payroll.methods");
  const format = useFormatter();
  const name = useLocalizedName();
  const money = useMoney();
  const runTitle = useRunTitle();
  const canCancel = useCanReverseMoney();
  const [range, setRange] = useState(thisMonth);
  const [showCancelled, setShowCancelled] = useState(false);
  const [page, setPage] = useState(1);
  const [cancelling, setCancelling] = useState<{ id: string; label: string } | null>(null);
  const [printing, setPrinting] = useState<string | null>(null);
  const stopPrinting = useCallback(() => setPrinting(null), []);
  const payments = useSalaryPayments({ from: range.from, to: range.to, includeCancelled: showCancelled, page, limit: LIMIT });
  const rows = payments.data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((payments.data?.meta.total ?? 0) / LIMIT));
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium", timeZone: "UTC" });
  const label = (p: PaymentRow) => `${p.voucherNo} · ${name(p.payslip)} · ${money(p.amount)}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <DayRange value={range} onChange={(v) => (setRange(v), setPage(1))} idPrefix="salary-payments" />
        <div className="flex items-center gap-2 pb-1.5">
          <Switch id="show-cancelled" checked={showCancelled} onCheckedChange={(v) => (setShowCancelled(v), setPage(1))} />
          <Label htmlFor="show-cancelled" className="text-sm font-normal">
            {t("showCancelled")}
          </Label>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Tile icon={Banknote} label={t("total")} value={money(payments.data?.totalPaid ?? "0")} sub={t("count", { count: payments.data?.meta.total ?? 0 })} />
      </div>

      <ListState isPending={payments.isPending} error={payments.error} onRetry={() => payments.refetch()} empty={rows.length === 0 ? t("empty") : null}>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("columns.voucher")}</TableHead>
                <TableHead>{t("columns.date")}</TableHead>
                <TableHead>{t("columns.employee")}</TableHead>
                <TableHead>{t("columns.for")}</TableHead>
                <TableHead>{t("columns.fund")}</TableHead>
                <TableHead className="text-right">{t("columns.amount")}</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id} className={cn(p.cancelledAt && "opacity-60")}>
                  <TableCell className="tabular-nums">
                    {p.voucherNo}
                    {p.cancelledAt && (
                      <Badge variant="outline" className="ml-2 border-rose-300 text-rose-700" title={p.cancelReason ?? undefined}>
                        {t("cancelled")}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{day(p.paidOn)}</TableCell>
                  <TableCell>
                    <div className="font-medium">{name(p.payslip)}</div>
                    <div className="text-xs text-muted-foreground">{[p.payslip.employee.employeeNo, p.payslip.designation].filter(Boolean).join(" · ")}</div>
                  </TableCell>
                  <TableCell className="text-sm">{runTitle(p.payslip.run)}</TableCell>
                  <TableCell className="text-sm">
                    {p.fund ? name(p.fund) : "—"}
                    <div className="text-xs text-muted-foreground">
                      {tMethod(p.method)}
                      {p.reference && ` · ${p.reference}`}
                    </div>
                  </TableCell>
                  <TableCell className={cn("text-right font-semibold tabular-nums", p.cancelledAt && "line-through")}>{money(p.amount)}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8" aria-label={t("actionsFor", { voucher: p.voucherNo })}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        <DropdownMenuItem onSelect={() => setPrinting(p.payslip.id)}>
                          <Printer /> {t("printPayslip")}
                        </DropdownMenuItem>
                        {canCancel && !p.cancelledAt && (
                          <DropdownMenuItem variant="destructive" onSelect={() => setCancelling({ id: p.id, label: label(p) })}>
                            <Ban /> {t("cancel")}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {totalPages > 1 && <Pager page={page} totalPages={totalPages} onPage={setPage} />}
      </ListState>

      <CancelPaymentDialog payment={cancelling} onClose={() => setCancelling(null)} />
      {printing && <PrintPayslip payslipId={printing} onDone={stopPrinting} />}
    </div>
  );
}

/* One payslip with all its payments, fetched and printed. */
function PrintPayslip({ payslipId, onDone }: { payslipId: string; onDone: () => void }) {
  const payslip = usePayslip(payslipId);
  if (!payslip.data) return null;
  return (
    <PrintLayer onDone={onDone}>
      <PayslipView payslip={payslip.data} run={payslip.data.run} school={payslip.data.school} payments={payslip.data.payments} />
    </PrintLayer>
  );
}
