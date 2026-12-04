"use client";

import {
  ArrowLeft,
  BadgeCheck,
  Banknote,
  CircleDashed,
  FileText,
  Lock,
  MoreHorizontal,
  Pencil,
  Printer,
  RefreshCw,
  Trash2,
  Undo2,
  Users,
  Wallet,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { ExportMenu } from "@/components/data/ExportMenu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { datedFileName, type ListExport } from "@/lib/export/listExport";
import { useLocalizedName } from "@/lib/i18n/names";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { useMoney } from "@/lib/school/finance";
import {
  useDeleteRun,
  useFinalizeRun,
  usePayrollRun,
  useRefreshRun,
  useRemovePayslip,
  useReopenRun,
  type Payslip,
  type RunDetail,
} from "@/lib/school/payroll";
import { cn } from "@/lib/utils";
import { Tile } from "../finance/money/LedgerTab";
import { ListState, NameCell } from "../finance/shared";
import { EditPayslipDialog, PayAllDialog, PayDialog } from "./PayrollDialogs";
import { PayslipSheets, PrintLayer, SalarySheet, useRunTitle } from "./PayrollPrint";

type Confirm = "finalize" | "reopen" | "refresh" | "delete" | { remove: Payslip };
type Print = { sheet: true } | { payslips: Payslip[] };

/*
 * One payroll (a month's salary or a bonus): its payslips with what each earns, is cut, nets,
 * has been paid and still owes. A draft is edited and finalized; a finalized one is paid.
 */
export function RunSheet({ runId, canManage, canPay, onBack, onDeleted }: { runId: string; canManage: boolean; canPay: boolean; onBack?: () => void; onDeleted?: () => void }) {
  const t = useTranslations("school.payroll.sheet");
  const run = usePayrollRun(runId);
  return (
    <div className="space-y-4">
      {onBack && (
        <Button variant="ghost" size="sm" className="no-print -ml-2" onClick={onBack}>
          <ArrowLeft /> {t("back")}
        </Button>
      )}
      <ListState isPending={run.isPending} error={run.error} onRetry={() => run.refetch()} empty={null}>
        {run.data && <Sheet detail={run.data} canManage={canManage} canPay={canPay} onDeleted={onDeleted} />}
      </ListState>
    </div>
  );
}

function Sheet({ detail, canManage, canPay, onDeleted }: { detail: RunDetail; canManage: boolean; canPay: boolean; onDeleted?: () => void }) {
  const t = useTranslations("school.payroll.sheet");
  const tExport = useTranslations("school.payroll.print");
  const format = useFormatter();
  const name = useLocalizedName();
  const money = useMoney();
  const describeError = useErrorMessage();
  const runTitle = useRunTitle();
  const finalize = useFinalizeRun();
  const reopen = useReopenRun();
  const refresh = useRefreshRun();
  const remove = useDeleteRun();
  const removeSlip = useRemovePayslip();
  const [editing, setEditing] = useState<Payslip | null>(null);
  const [paying, setPaying] = useState<Payslip | null>(null);
  const [payingAll, setPayingAll] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [print, setPrint] = useState<Print | null>(null);
  const donePrinting = useCallback(() => setPrint(null), []);

  const { run, payslips, totals } = detail;
  const isDraft = run.status === "DRAFT";
  const isSalary = run.kind === "SALARY";
  const title = runTitle(run);
  const allowances = (p: Payslip) => p.lines.filter((l) => l.kind === "ALLOWANCE").reduce((s, l) => s + Number(l.amount), 0);
  const busy = finalize.isPending || reopen.isPending || refresh.isPending || remove.isPending || removeSlip.isPending;

  const act = () => {
    if (!confirm) return;
    const done = (message: string) => ({ onSuccess: () => (toast.success(message), setConfirm(null)), onError: (e: unknown) => (toast.error(describeError(e)), setConfirm(null)) });
    if (confirm === "finalize") finalize.mutate(run.id, done(t("finalized")));
    else if (confirm === "reopen") reopen.mutate(run.id, done(t("reopened")));
    else if (confirm === "refresh") refresh.mutate(run.id, done(t("refreshed")));
    else if (confirm === "delete") remove.mutate(run.id, { ...done(t("deleted")), onSuccess: () => (toast.success(t("deleted")), setConfirm(null), onDeleted?.()) });
    else removeSlip.mutate(confirm.remove.id, done(t("removed", { name: name(confirm.remove) })));
  };

  const exportList = async (): Promise<ListExport> => {
    const cols = detail.columns;
    const amountOf = (p: Payslip, key: string) =>
      p.lines.filter((l) => `${l.kind}:${l.headId ?? `${l.nameEn ?? ""}|${l.nameBn ?? ""}`}` === key).reduce((s, l) => s + Number(l.amount), 0);
    return {
      fileName: datedFileName(isSalary ? `salary-${run.month}` : `bonus-${run.month}`),
      school: detail.school ? name(detail.school) : "",
      title,
      subtitle: t("exportSubtitle", { count: totals.employees, net: money(totals.net) }),
      columns: [
        { header: tExport("employeeNo") },
        { header: tExport("employee") },
        { header: tExport("designation") },
        ...(isSalary ? [{ header: tExport("basic"), align: "right" as const }] : []),
        ...cols.filter((c) => c.kind === "ALLOWANCE").map((c) => ({ header: name(c), align: "right" as const })),
        { header: tExport("gross"), align: "right" },
        ...cols.filter((c) => c.kind === "DEDUCTION").map((c) => ({ header: name(c), align: "right" as const })),
        { header: tExport("net"), align: "right" },
        { header: t("columns.paid"), align: "right" },
        { header: t("columns.due"), align: "right" },
        ...(isSalary ? [{ header: t("columns.absent"), align: "right" as const }] : []),
      ],
      rows: payslips.map((p) => [
        p.employee.employeeNo,
        name(p),
        p.designation ?? "",
        ...(isSalary ? [Number(p.basic)] : []),
        ...cols.filter((c) => c.kind === "ALLOWANCE").map((c) => amountOf(p, c.key)),
        Number(p.gross),
        ...cols.filter((c) => c.kind === "DEDUCTION").map((c) => amountOf(p, c.key)),
        Number(p.net),
        Number(p.paid),
        Number(p.due),
        ...(isSalary ? [p.absentDays ?? ""] : []),
      ]),
    };
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
            {title}
            <Badge variant={isDraft ? "outline" : "secondary"} className="gap-1">
              {isDraft ? <CircleDashed className="size-3" /> : <BadgeCheck className="size-3" />}
              {t(isDraft ? "draft" : "final")}
            </Badge>
          </h2>
          <p className="text-sm text-muted-foreground">{t(isDraft ? "draftHint" : "finalHint")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isDraft && canManage && (
            <Button onClick={() => setConfirm("finalize")} disabled={busy || payslips.length === 0}>
              <Lock /> {t("finalize")}
            </Button>
          )}
          {!isDraft && canPay && Number(totals.due) > 0 && (
            <Button onClick={() => setPayingAll(true)}>
              <Wallet /> {t("payAll", { total: money(totals.due) })}
            </Button>
          )}
          <Button variant="outline" onClick={() => setPrint({ sheet: true })} disabled={payslips.length === 0}>
            <Printer /> {t("printSheet")}
          </Button>
          <ExportMenu load={exportList} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label={t("more")}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem onSelect={() => setPrint({ payslips })} disabled={payslips.length === 0}>
                <FileText /> {t("printPayslips")}
              </DropdownMenuItem>
              {canManage && isDraft && isSalary && (
                <DropdownMenuItem onSelect={() => setConfirm("refresh")}>
                  <RefreshCw /> {t("refresh")}
                </DropdownMenuItem>
              )}
              {canManage && !isDraft && Number(totals.paid) === 0 && (
                <DropdownMenuItem onSelect={() => setConfirm("reopen")}>
                  <Undo2 /> {t("reopen")}
                </DropdownMenuItem>
              )}
              {canManage && isDraft && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setConfirm("delete")}>
                    <Trash2 /> {t("delete")}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="no-print grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile icon={Users} label={t("tiles.employees")} value={format.number(totals.employees)} />
        <Tile icon={Banknote} label={t("tiles.net")} value={money(totals.net)} sub={t("tiles.netSub", { gross: money(totals.gross), cuts: money(totals.deductions) })} />
        <Tile icon={BadgeCheck} label={t("tiles.paid")} value={money(totals.paid)} />
        <Tile icon={Wallet} label={t("tiles.due")} value={money(totals.due)} />
      </div>

      <div className="no-print overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("columns.employee")}</TableHead>
              {isSalary && <TableHead className="text-right">{t("columns.basic")}</TableHead>}
              <TableHead className="text-right">{t(isSalary ? "columns.allowances" : "columns.bonus")}</TableHead>
              {isSalary && <TableHead className="text-right">{t("columns.deductions")}</TableHead>}
              <TableHead className="text-right">{t("columns.net")}</TableHead>
              <TableHead className="text-right">{t("columns.paid")}</TableHead>
              <TableHead className="text-right">{t("columns.due")}</TableHead>
              {isSalary && <TableHead className="text-right">{t("columns.absent")}</TableHead>}
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {payslips.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                  {t("empty")}
                </TableCell>
              </TableRow>
            ) : (
              payslips.map((p) => {
                const due = Number(p.due);
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <NameCell record={p} />
                      <div className="text-xs text-muted-foreground">{[p.employee.employeeNo, p.designation].filter(Boolean).join(" · ")}</div>
                    </TableCell>
                    {isSalary && <TableCell className="text-right tabular-nums">{money(p.basic)}</TableCell>}
                    <TableCell className="text-right tabular-nums">{money(allowances(p))}</TableCell>
                    {isSalary && <TableCell className="text-right tabular-nums">{Number(p.deductions) ? money(p.deductions) : "—"}</TableCell>}
                    <TableCell className="text-right font-semibold tabular-nums">{money(p.net)}</TableCell>
                    <TableCell className="text-right tabular-nums">{Number(p.paid) ? money(p.paid) : "—"}</TableCell>
                    <TableCell className={cn("text-right tabular-nums", due > 0 && !isDraft && "font-medium text-rose-700 dark:text-rose-400")}>
                      {due > 0 ? money(due) : <span className="text-emerald-700 dark:text-emerald-400">{t("paidFull")}</span>}
                    </TableCell>
                    {isSalary && <TableCell className="text-right tabular-nums">{p.absentDays === null ? "—" : format.number(p.absentDays)}</TableCell>}
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-8" aria-label={t("rowActions", { name: name(p) })}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          {isDraft && canManage && (
                            <DropdownMenuItem onSelect={() => setEditing(p)}>
                              <Pencil /> {t("edit")}
                            </DropdownMenuItem>
                          )}
                          {!isDraft && canPay && due > 0 && (
                            <DropdownMenuItem onSelect={() => setPaying(p)}>
                              <Wallet /> {t("pay")}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onSelect={() => setPrint({ payslips: [p] })}>
                            <Printer /> {t("printPayslip")}
                          </DropdownMenuItem>
                          {isDraft && canManage && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onSelect={() => setConfirm({ remove: p })}>
                                <Trash2 /> {t("remove")}
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
          {payslips.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell className="font-semibold">{t("total")}</TableCell>
                {isSalary && <TableCell className="text-right tabular-nums">{money(payslips.reduce((s, p) => s + Number(p.basic), 0))}</TableCell>}
                <TableCell className="text-right tabular-nums">{money(payslips.reduce((s, p) => s + allowances(p), 0))}</TableCell>
                {isSalary && <TableCell className="text-right tabular-nums">{money(totals.deductions)}</TableCell>}
                <TableCell className="text-right font-semibold tabular-nums">{money(totals.net)}</TableCell>
                <TableCell className="text-right tabular-nums">{money(totals.paid)}</TableCell>
                <TableCell className="text-right tabular-nums">{money(totals.due)}</TableCell>
                {isSalary && <TableCell />}
                <TableCell />
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>

      <EditPayslipDialog payslip={editing} showBasic={isSalary} onClose={() => setEditing(null)} />
      <PayDialog payslip={paying} onClose={() => setPaying(null)} />
      <PayAllDialog
        run={payingAll ? { id: run.id, title, due: totals.due, count: payslips.filter((p) => Number(p.due) > 0).length } : null}
        onClose={() => setPayingAll(false)}
      />

      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === null ? "" : typeof confirm === "string" ? t(`confirm.${confirm}.title`) : t("confirm.remove.title", { name: name(confirm.remove) })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === null ? "" : typeof confirm === "string" ? t(`confirm.${confirm}.description`) : t("confirm.remove.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{t("confirm.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                act();
              }}
              className={cn((confirm === "delete" || (confirm && typeof confirm !== "string")) && "bg-destructive text-white hover:bg-destructive/90")}
            >
              {confirm === null ? "" : typeof confirm === "string" ? t(`confirm.${confirm}.action`) : t("confirm.remove.action")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {print && (
        <PrintLayer onDone={donePrinting}>
          {"sheet" in print ? <SalarySheet detail={detail} /> : <PayslipSheets detail={detail} payslips={print.payslips} />}
        </PrintLayer>
      )}
    </div>
  );
}
