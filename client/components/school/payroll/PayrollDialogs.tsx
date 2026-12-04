"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { bangladeshDay } from "@/lib/dates";
import { useLocalizedName } from "@/lib/i18n/names";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { useFunds, useMoney } from "@/lib/school/finance";
import {
  useCancelSalaryPayment,
  usePayAll,
  usePaySalary,
  useUpdatePayslip,
  type Payslip,
  type PayslipLine,
  type SalaryHeadKind,
  type SalaryPaymentMethod,
} from "@/lib/school/payroll";
import { Field, parseMoney, TakaInput } from "../finance/formBits";
import { DayInput } from "../finance/money/MoneyDialogs";
import { useSchoolLanguage } from "../NameFields";

const METHODS: SalaryPaymentMethod[] = ["CASH", "BANK", "MOBILE"];
const today = () => bangladeshDay(new Date().toISOString());

/* The fund the money comes out of (active ones, with what each holds), method, date and reference. */
function PaymentFields({
  value,
  onChange,
}: {
  value: { fundId: string; method: SalaryPaymentMethod; paidOn: string; reference: string };
  onChange: (v: Partial<{ fundId: string; method: SalaryPaymentMethod; paidOn: string; reference: string }>) => void;
}) {
  const t = useTranslations("school.payroll.pay");
  const tMethod = useTranslations("school.payroll.methods");
  const name = useLocalizedName();
  const money = useMoney();
  const funds = useFunds();
  const active = (funds.data ?? []).filter((f) => f.isActive);
  return (
    <>
      <Field label={t("fund")} required>
        <Select value={value.fundId} onValueChange={(fundId) => onChange({ fundId })}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder={t("chooseFund")} />
          </SelectTrigger>
          <SelectContent>
            {active.map((f) => (
              <SelectItem key={f.id} value={f.id}>
                {name(f)} · {money(f.balance)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("method")} required>
          <Select value={value.method} onValueChange={(method) => onChange({ method: method as SalaryPaymentMethod })}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {tMethod(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t("date")} htmlFor="pay-date" required>
          <DayInput id="pay-date" value={value.paidOn} onChange={(paidOn) => onChange({ paidOn })} />
        </Field>
      </div>
      {value.method !== "CASH" && (
        <Field label={t("reference")} htmlFor="pay-ref" hint={t("referenceHint")}>
          <Input id="pay-ref" maxLength={100} value={value.reference} onChange={(e) => onChange({ reference: e.target.value })} />
        </Field>
      )}
    </>
  );
}

const usePaymentState = (method: SalaryPaymentMethod = "CASH") => {
  const [v, setV] = useState({ fundId: "", method, paidOn: today(), reference: "" });
  return [v, (change: Partial<typeof v>) => setV((x) => ({ ...x, ...change }))] as const;
};

// --------------------------------------------------------------------- pay

/** Money for one payslip: any amount up to what is still due. */
export function PayDialog({ payslip, onClose }: { payslip: Payslip | null; onClose: () => void }) {
  const t = useTranslations("school.payroll.pay");
  const name = useLocalizedName();
  return (
    <Dialog open={!!payslip} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title", { name: payslip ? name(payslip) : "" })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {payslip && <PayForm key={payslip.id} payslip={payslip} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function PayForm({ payslip, onDone }: { payslip: Payslip; onDone: () => void }) {
  const t = useTranslations("school.payroll.pay");
  const tCommon = useTranslations("common");
  const money = useMoney();
  const describeError = useErrorMessage();
  const pay = usePaySalary();
  const [state, set] = usePaymentState(payslip.employee.paymentMethod);
  const [amount, setAmount] = useState(String(Number(payslip.due)));
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const value = parseMoney(amount);
    if (!state.fundId) return setError(t("chooseFund"));
    if (!(value > 0)) return setError(t("amountInvalid"));
    if (value > Number(payslip.due)) return setError(t("tooMuch", { due: money(payslip.due) }));
    setError(null);
    pay.mutate(
      { payslipId: payslip.id, body: { fundId: state.fundId, amount: value, paidOn: state.paidOn, method: state.method, reference: state.reference.trim() || null } },
      {
        onSuccess: (r) => {
          toast.success(t("paid", { amount: money(value), voucher: r.payment.voucherNo }));
          onDone();
        },
        onError: (e) => setError(describeError(e)),
      },
    );
  };

  return (
    <div className="space-y-4">
      <FormError message={error} />
      <p className="text-sm text-muted-foreground">{t("dueNow", { net: money(payslip.net), paid: money(payslip.paid), due: money(payslip.due) })}</p>
      <Field label={t("amount")} htmlFor="pay-amount" required>
        <TakaInput id="pay-amount" value={amount} onChange={setAmount} />
      </Field>
      <PaymentFields value={state} onChange={set} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={pay.isPending}>
          {tCommon("cancel")}
        </Button>
        <Button onClick={submit} disabled={pay.isPending}>
          {pay.isPending ? t("saving") : t("save")}
        </Button>
      </DialogFooter>
    </div>
  );
}

/** Everything still due on a finalized payroll, from one fund. */
export function PayAllDialog({ run, onClose }: { run: { id: string; title: string; due: string; count: number } | null; onClose: () => void }) {
  const t = useTranslations("school.payroll.payAll");
  return (
    <Dialog open={!!run} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{run?.title}</DialogDescription>
        </DialogHeader>
        {run && <PayAllForm key={run.id} run={run} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function PayAllForm({ run, onDone }: { run: { id: string; due: string; count: number }; onDone: () => void }) {
  const t = useTranslations("school.payroll.payAll");
  const tCommon = useTranslations("common");
  const money = useMoney();
  const describeError = useErrorMessage();
  const payAll = usePayAll();
  const [state, set] = usePaymentState();
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!state.fundId) return setError(t("chooseFund"));
    setError(null);
    payAll.mutate(
      { runId: run.id, body: { fundId: state.fundId, paidOn: state.paidOn, method: state.method, reference: state.reference.trim() || null } },
      {
        onSuccess: (r) => {
          toast.success(t("paid", { count: r.paid, total: money(r.total) }));
          onDone();
        },
        onError: (e) => setError(describeError(e)),
      },
    );
  };

  return (
    <div className="space-y-4">
      <FormError message={error} />
      <p className="rounded-md bg-muted px-3 py-2 text-sm">{t("summary", { count: run.count, total: money(run.due) })}</p>
      <PaymentFields value={state} onChange={set} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={payAll.isPending}>
          {tCommon("cancel")}
        </Button>
        <Button onClick={submit} disabled={payAll.isPending}>
          {payAll.isPending ? t("saving") : t("save", { total: money(run.due) })}
        </Button>
      </DialogFooter>
    </div>
  );
}

// -------------------------------------------------------------------- edit

type EditLine = { headId: string | null; nameEn: string; nameBn: string; kind: SalaryHeadKind; amount: string; note: string };

const toEdit = (l: PayslipLine): EditLine => ({
  headId: l.headId ?? null,
  nameEn: l.nameEn ?? "",
  nameBn: l.nameBn ?? "",
  kind: l.kind,
  amount: String(Number(l.amount)),
  note: l.note ?? "",
});

/** A payslip of a draft: its basic pay, each line's amount, and one-off additions or cuts. */
export function EditPayslipDialog({ payslip, showBasic, onClose }: { payslip: Payslip | null; showBasic: boolean; onClose: () => void }) {
  const t = useTranslations("school.payroll.edit");
  const name = useLocalizedName();
  return (
    <Dialog open={!!payslip} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("title", { name: payslip ? name(payslip) : "" })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {payslip && <EditForm key={payslip.id} payslip={payslip} showBasic={showBasic} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({ payslip, showBasic, onDone }: { payslip: Payslip; showBasic: boolean; onDone: () => void }) {
  const t = useTranslations("school.payroll.edit");
  const tCommon = useTranslations("common");
  const money = useMoney();
  const language = useSchoolLanguage();
  const describeError = useErrorMessage();
  const update = useUpdatePayslip();
  const [basic, setBasic] = useState(String(Number(payslip.basic)));
  const [lines, setLines] = useState<EditLine[]>(payslip.lines.map(toEdit));
  const [error, setError] = useState<string | null>(null);
  const nameField = language === "BN" ? "nameBn" : "nameEn";

  const set = (i: number, change: Partial<EditLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...change } : l)));
  const add = (kind: SalaryHeadKind) => setLines((ls) => [...ls, { headId: null, nameEn: "", nameBn: "", kind, amount: "", note: "" }]);
  const num = (v: string) => (v.trim() === "" ? 0 : parseMoney(v));
  const gross = num(basic) + lines.filter((l) => l.kind === "ALLOWANCE").reduce((s, l) => s + (num(l.amount) || 0), 0);
  const cuts = lines.filter((l) => l.kind === "DEDUCTION").reduce((s, l) => s + (num(l.amount) || 0), 0);

  const submit = () => {
    if (Number.isNaN(num(basic)) || lines.some((l) => Number.isNaN(num(l.amount)))) return setError(t("amountInvalid"));
    if (lines.some((l) => !l.nameEn.trim() && !l.nameBn.trim())) return setError(t("nameMissing"));
    if (cuts > gross) return setError(t("tooMuchCut"));
    setError(null);
    update.mutate(
      {
        payslipId: payslip.id,
        body: {
          ...(showBasic ? { basic: num(basic) } : {}),
          lines: lines.map((l) => ({
            headId: l.headId,
            nameEn: l.nameEn.trim() || null,
            nameBn: l.nameBn.trim() || null,
            kind: l.kind,
            amount: num(l.amount),
            note: l.note.trim() || null,
          })),
        },
      },
      { onSuccess: () => (toast.success(t("saved")), onDone()), onError: (e) => setError(describeError(e)) },
    );
  };

  const section = (kind: SalaryHeadKind) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{t(kind === "ALLOWANCE" ? "allowances" : "deductions")}</h3>
        <Button type="button" variant="outline" size="sm" onClick={() => add(kind)}>
          <Plus /> {t(kind === "ALLOWANCE" ? "addAllowance" : "addDeduction")}
        </Button>
      </div>
      {lines.every((l) => l.kind !== kind) && <p className="text-xs text-muted-foreground">{t("none")}</p>}
      {lines.map((l, i) =>
        l.kind !== kind ? null : (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-2">
            {l.headId ? (
              <div className="pt-2 text-sm font-medium">{(language === "BN" ? l.nameBn : l.nameEn) || l.nameEn || l.nameBn}</div>
            ) : (
              <div className="space-y-1">
                <Input placeholder={t("linePlaceholder")} value={l[nameField]} maxLength={100} onChange={(e) => set(i, { [nameField]: e.target.value })} />
                <Input placeholder={t("notePlaceholder")} value={l.note} maxLength={200} className="h-8 text-xs" onChange={(e) => set(i, { note: e.target.value })} />
              </div>
            )}
            <TakaInput id={`line-${i}`} value={l.amount} onChange={(amount) => set(i, { amount })} />
            <Button type="button" variant="ghost" size="icon" aria-label={t("remove")} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
              <Trash2 />
            </Button>
          </div>
        ),
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <FormError message={error} />
      {showBasic && (
        <Field label={t("basic")} htmlFor="edit-basic">
          <TakaInput id="edit-basic" value={basic} onChange={setBasic} />
        </Field>
      )}
      {section("ALLOWANCE")}
      {section("DEDUCTION")}
      <div className="flex flex-wrap justify-end gap-x-5 gap-y-1 rounded-md bg-muted px-3 py-2 text-sm tabular-nums">
        <span>{t("grossIs", { amount: money(gross) })}</span>
        <span>{t("cutsAre", { amount: money(cuts) })}</span>
        <span className="font-semibold">{t("netIs", { amount: money(gross - cuts) })}</span>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={update.isPending}>
          {tCommon("cancel")}
        </Button>
        <Button onClick={submit} disabled={update.isPending}>
          {update.isPending ? t("saving") : t("save")}
        </Button>
      </DialogFooter>
    </div>
  );
}

// ------------------------------------------------------------------ cancel

/** A payment taken back (the super admin): the money returns to its fund and the payslip owes it again. */
export function CancelPaymentDialog({ payment, onClose }: { payment: { id: string; label: string } | null; onClose: () => void }) {
  const t = useTranslations("school.payroll.cancel");
  const tCommon = useTranslations("common");
  const describeError = useErrorMessage();
  const cancel = useCancelSalaryPayment();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setReason("");
    setError(null);
    onClose();
  };
  const submit = () => {
    if (reason.trim().length < 3) return setError(t("reasonRequired"));
    cancel.mutate(
      { paymentId: payment!.id, reason: reason.trim() },
      { onSuccess: () => (toast.success(t("done")), close()), onError: (e) => setError(describeError(e)) },
    );
  };
  return (
    <Dialog open={!!payment} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{payment ? t("description", { payment: payment.label }) : ""}</DialogDescription>
        </DialogHeader>
        <FormError message={error} />
        <Field label={t("reason")} htmlFor="cancel-reason" required>
          <Textarea id="cancel-reason" rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={cancel.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button variant="destructive" onClick={submit} disabled={cancel.isPending}>
            {cancel.isPending ? t("saving") : t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
