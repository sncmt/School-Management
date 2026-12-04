"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { amountInWords } from "@/lib/i18n/amountInWords";
import { useLocalizedName } from "@/lib/i18n/names";
import { useMoney } from "@/lib/school/finance";
import type { Payslip, PayrollRun, PrintSchool, RunColumn, RunDetail, SalaryPayment } from "@/lib/school/payroll";
import { cn } from "@/lib/utils";

/*
 * What payroll prints: payslips (two to an A4 sheet) and the month's salary sheet (landscape,
 * with a signature column). Drawn into a print-only layer at the end of the page and printed
 * with the browser's dialog, like the money receipts.
 */

/** Renders `children` for printing only (hidden on screen), then opens the print dialog once. */
export function PrintLayer({ children, onDone }: { children: ReactNode; onDone: () => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (!ready) return;
    // let the layer and its images lay out first
    const id = window.setTimeout(() => {
      window.print();
      onDone();
    }, 300);
    return () => window.clearTimeout(id);
  }, [ready, onDone]);
  if (!ready) return null;
  return createPortal(<div className="print-area hidden print:block">{children}</div>, document.body);
}

/* "November 2026" for "2026-11". */
const useMonthLabel = () => {
  const format = useFormatter();
  return (month: string) => format.dateTime(new Date(`${month}-01T00:00:00Z`), { month: "long", year: "numeric", timeZone: "UTC" });
};

/** "Salary · November 2026", or the bonus's own name and month. */
export const useRunTitle = () => {
  const t = useTranslations("school.payroll");
  const name = useLocalizedName();
  const monthLabel = useMonthLabel();
  return (run: Pick<PayrollRun, "kind" | "month" | "titleEn" | "titleBn">) =>
    run.kind === "SALARY"
      ? t("salaryOf", { month: monthLabel(run.month) })
      : `${name({ nameEn: run.titleEn, nameBn: run.titleBn }) || t("bonus.label")} · ${monthLabel(run.month)}`;
};

function SchoolHeader({ school, title, compact }: { school: PrintSchool | null; title: string; compact?: boolean }) {
  const name = useLocalizedName();
  return (
    <header className="flex items-center gap-3 border-b border-neutral-400 pb-2">
      {school?.logo && (
        // eslint-disable-next-line @next/next/no-img-element -- signed links to private storage
        <img src={school.logo} alt="" className={compact ? "size-10 object-contain" : "size-12 object-contain"} />
      )}
      <div className="min-w-0 flex-1 text-center">
        <div className={cn("font-bold", compact ? "text-[15px]" : "text-lg")}>{school ? name(school) : ""}</div>
        {school?.address && <div className="text-[11px] text-neutral-600">{school.address}</div>}
        <div className={cn("mt-0.5 font-semibold", compact ? "text-[13px]" : "text-[15px]")}>{title}</div>
      </div>
      {school?.logo && <span className={compact ? "size-10" : "size-12"} />}
    </header>
  );
}

// ----------------------------------------------------------------- payslip

/** One payslip: half an A4 sheet, with the net amount in words. Payments are listed when given. */
export function PayslipView({ payslip, run, school, payments }: { payslip: Payslip; run: PayrollRun; school: PrintSchool | null; payments?: SalaryPayment[] }) {
  const t = useTranslations("school.payroll.print");
  const tMethod = useTranslations("school.payroll.methods");
  const name = useLocalizedName();
  const money = useMoney();
  const format = useFormatter();
  const locale = useLocale() as "en" | "bn";
  const runTitle = useRunTitle();
  const earnings = payslip.lines.filter((l) => l.kind === "ALLOWANCE");
  const cuts = payslip.lines.filter((l) => l.kind === "DEDUCTION");
  const rows = Math.max(earnings.length + (Number(payslip.basic) > 0 ? 1 : 0), cuts.length, 1);
  const earnRows = [...(Number(payslip.basic) > 0 ? [{ label: t("basic"), amount: payslip.basic }] : []), ...earnings.map((l) => ({ label: name(l), amount: l.amount }))];
  const cutRows = cuts.map((l) => ({ label: name(l), amount: l.amount }));
  const stood = payments?.filter((p) => !p.cancelledAt) ?? [];

  return (
    <article className="print-payslip flex h-[132mm] flex-col overflow-hidden border border-neutral-400 p-[5mm] text-[12px] leading-snug text-neutral-900">
      <SchoolHeader school={school} title={`${t("payslip")} · ${runTitle(run)}`} compact />
      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-0.5">
        <Info label={t("employee")}>{name(payslip)}</Info>
        <Info label={t("employeeNo")}>{payslip.employee.employeeNo}</Info>
        <Info label={t("designation")}>{payslip.designation ?? "—"}</Info>
        <Info label={t("paidBy")}>
          {tMethod(payslip.employee.paymentMethod)}
          {payslip.employee.paymentMethod === "BANK" && payslip.employee.accountNo && ` · ${[payslip.employee.bankName, payslip.employee.accountNo].filter(Boolean).join(" ")}`}
        </Info>
        {payslip.absentDays !== null && <Info label={t("absentDays")}>{format.number(payslip.absentDays)}</Info>}
      </dl>

      <table className="mt-2 w-full border-collapse">
        <thead>
          <tr className="bg-neutral-100">
            <th className="border border-neutral-300 px-2 py-1 text-left">{t("earnings")}</th>
            <th className="w-24 border border-neutral-300 px-2 py-1 text-right">{t("amount")}</th>
            <th className="border border-neutral-300 px-2 py-1 text-left">{t("deductions")}</th>
            <th className="w-24 border border-neutral-300 px-2 py-1 text-right">{t("amount")}</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i}>
              <td className="border border-neutral-300 px-2 py-0.5">{earnRows[i]?.label ?? ""}</td>
              <td className="border border-neutral-300 px-2 py-0.5 text-right tabular-nums">{earnRows[i] ? money(earnRows[i].amount) : ""}</td>
              <td className="border border-neutral-300 px-2 py-0.5">{cutRows[i]?.label ?? ""}</td>
              <td className="border border-neutral-300 px-2 py-0.5 text-right tabular-nums">{cutRows[i] ? money(cutRows[i].amount) : ""}</td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td className="border border-neutral-300 px-2 py-1">{t("gross")}</td>
            <td className="border border-neutral-300 px-2 py-1 text-right tabular-nums">{money(payslip.gross)}</td>
            <td className="border border-neutral-300 px-2 py-1">{t("totalDeductions")}</td>
            <td className="border border-neutral-300 px-2 py-1 text-right tabular-nums">{money(payslip.deductions)}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-2 flex items-baseline justify-between gap-3 rounded border border-neutral-400 px-2 py-1">
        <span className="font-semibold">{t("net")}</span>
        <span className="text-[15px] font-bold tabular-nums">{money(payslip.net)}</span>
      </div>
      <p className="mt-1 text-[11.5px]">
        <span className="text-neutral-600">{t("inWords")}: </span>
        <span className="font-medium">{amountInWords(payslip.net, locale)}</span>
      </p>
      <p className="mt-0.5 text-[11.5px] text-neutral-700">
        {t("paidSoFar", { paid: money(payslip.paid), due: money(payslip.due) })}
        {stood.length > 0 &&
          ` · ${stood.map((p) => `${p.voucherNo} ${format.dateTime(new Date(p.paidOn), { dateStyle: "medium", timeZone: "UTC" })} ${money(p.amount)}`).join(", ")}`}
      </p>

      <div className="mt-auto grid grid-cols-3 gap-6 pt-6 text-center text-[11px]">
        {[t("signEmployee"), t("signAccounts"), t("signHead")].map((s) => (
          <div key={s} className="border-t border-neutral-500 pt-0.5">
            {s}
          </div>
        ))}
      </div>
    </article>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-1.5">
      <dt className="shrink-0 text-neutral-600">{label}:</dt>
      <dd className="min-w-0 font-medium">{children}</dd>
    </div>
  );
}

/** Payslips two to an A4 sheet, with a cut line between them. */
export function PayslipSheets({ detail, payslips }: { detail: Pick<RunDetail, "run" | "school">; payslips: Payslip[] }) {
  const pairs: Payslip[][] = [];
  for (let i = 0; i < payslips.length; i += 2) pairs.push(payslips.slice(i, i + 2));
  return (
    <>
      {pairs.map((pair, i) => (
        <section key={i} className="print-page flex flex-col gap-[5mm]">
          {pair.map((p, j) => (
            <div key={p.id}>
              <PayslipView payslip={p} run={detail.run} school={detail.school} />
              {j === 0 && pair.length > 1 && <div className="mt-[2.5mm] border-t border-dashed border-neutral-400" />}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

// ------------------------------------------------------------ salary sheet

/** The run's salary sheet: one row per employee, a column per allowance and deduction, signatures. */
export function SalarySheet({ detail }: { detail: RunDetail }) {
  const t = useTranslations("school.payroll.print");
  const name = useLocalizedName();
  const money = useMoney();
  const format = useFormatter();
  const runTitle = useRunTitle();
  const allowances = detail.columns.filter((c) => c.kind === "ALLOWANCE");
  const deductions = detail.columns.filter((c) => c.kind === "DEDUCTION");
  const showBasic = detail.run.kind === "SALARY";
  const amountOf = (p: Payslip, c: RunColumn) =>
    p.lines.filter((l) => `${l.kind}:${l.headId ?? `${l.nameEn ?? ""}|${l.nameBn ?? ""}`}` === c.key).reduce((s, l) => s + Number(l.amount), 0);
  const columnTotal = (c: RunColumn) => detail.payslips.reduce((s, p) => s + amountOf(p, c), 0);
  const cell = "border border-neutral-400 px-1.5 py-1";

  return (
    <section className="print-landscape text-[11px] leading-tight text-neutral-900">
      <SchoolHeader school={detail.school} title={`${t("salarySheet")} · ${runTitle(detail.run)}`} />
      <table className="mt-3 w-full border-collapse">
        <thead className="bg-neutral-100">
          <tr>
            <th className={cn(cell, "w-8")}>{t("sl")}</th>
            <th className={cn(cell, "text-left")}>{t("employee")}</th>
            {showBasic && <th className={cn(cell, "text-right")}>{t("basic")}</th>}
            {allowances.map((c) => (
              <th key={c.key} className={cn(cell, "text-right")}>
                {name(c)}
              </th>
            ))}
            <th className={cn(cell, "text-right")}>{t("gross")}</th>
            {deductions.map((c) => (
              <th key={c.key} className={cn(cell, "text-right")}>
                {name(c)}
              </th>
            ))}
            <th className={cn(cell, "text-right")}>{t("net")}</th>
            <th className={cn(cell, "w-28")}>{t("signature")}</th>
          </tr>
        </thead>
        <tbody>
          {detail.payslips.map((p, i) => (
            <tr key={p.id} className="break-inside-avoid">
              <td className={cn(cell, "text-center tabular-nums")}>{format.number(i + 1)}</td>
              <td className={cell}>
                <div className="font-medium">{name(p)}</div>
                <div className="text-[10px] text-neutral-600">
                  {[p.employee.employeeNo, p.designation].filter(Boolean).join(" · ")}
                </div>
              </td>
              {showBasic && <td className={cn(cell, "text-right tabular-nums")}>{money(p.basic)}</td>}
              {allowances.map((c) => (
                <td key={c.key} className={cn(cell, "text-right tabular-nums")}>
                  {amountOf(p, c) ? money(amountOf(p, c)) : "—"}
                </td>
              ))}
              <td className={cn(cell, "text-right tabular-nums")}>{money(p.gross)}</td>
              {deductions.map((c) => (
                <td key={c.key} className={cn(cell, "text-right tabular-nums")}>
                  {amountOf(p, c) ? money(amountOf(p, c)) : "—"}
                </td>
              ))}
              <td className={cn(cell, "text-right font-semibold tabular-nums")}>{money(p.net)}</td>
              <td className={cell} />
            </tr>
          ))}
          <tr className="bg-neutral-100 font-semibold">
            <td className={cell} />
            <td className={cell}>{t("total")}</td>
            {showBasic && <td className={cn(cell, "text-right tabular-nums")}>{money(detail.payslips.reduce((s, p) => s + Number(p.basic), 0))}</td>}
            {allowances.map((c) => (
              <td key={c.key} className={cn(cell, "text-right tabular-nums")}>
                {money(columnTotal(c))}
              </td>
            ))}
            <td className={cn(cell, "text-right tabular-nums")}>{money(detail.totals.gross)}</td>
            {deductions.map((c) => (
              <td key={c.key} className={cn(cell, "text-right tabular-nums")}>
                {money(columnTotal(c))}
              </td>
            ))}
            <td className={cn(cell, "text-right tabular-nums")}>{money(detail.totals.net)}</td>
            <td className={cell} />
          </tr>
        </tbody>
      </table>
      <p className="mt-2 text-[11px]">
        <span className="text-neutral-600">{t("totalInWords")}: </span>
        <TotalInWords amount={detail.totals.net} />
      </p>
      <div className="mt-12 grid grid-cols-3 gap-10 text-center text-[11px]">
        {[t("signPrepared"), t("signAccounts"), t("signHead")].map((s) => (
          <div key={s} className="border-t border-neutral-500 pt-0.5">
            {s}
          </div>
        ))}
      </div>
    </section>
  );
}

function TotalInWords({ amount }: { amount: string }) {
  const locale = useLocale() as "en" | "bn";
  return <span className="font-medium">{amountInWords(amount, locale)}</span>;
}
