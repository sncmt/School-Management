"use client";

import { Gift, Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/auth/AuthCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { bangladeshDay } from "@/lib/dates";
import { useLocalizedName } from "@/lib/i18n/names";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { useMoney } from "@/lib/school/finance";
import { monthOf, useEmployees, usePayrollRuns, usePrepareBonus } from "@/lib/school/payroll";
import { Field, parseMoney } from "../finance/formBits";
import { ListState } from "../finance/shared";
import { useSchoolLanguage } from "../NameFields";
import { RunSheet } from "./RunSheet";

/** Festival bonuses (Eid, Puja): each its own payroll, prepared, finalized and paid like a salary. */
export function BonusTab({ canManage, canPay }: { canManage: boolean; canPay: boolean }) {
  const t = useTranslations("school.payroll.bonus");
  const format = useFormatter();
  const name = useLocalizedName();
  const money = useMoney();
  const runs = usePayrollRuns("BONUS");
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const label = (m: string) => format.dateTime(new Date(`${m}-01T00:00:00Z`), { month: "long", year: "numeric", timeZone: "UTC" });

  if (open) return <RunSheet runId={open} canManage={canManage} canPay={canPay} onBack={() => setOpen(null)} onDeleted={() => setOpen(null)} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("description")}</p>
        {canManage && (
          <Button onClick={() => setAdding(true)}>
            <Plus /> {t("add")}
          </Button>
        )}
      </div>
      <ListState isPending={runs.isPending} error={runs.error} onRetry={() => runs.refetch()} empty={runs.data?.length === 0 ? t("empty") : null}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(runs.data ?? []).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setOpen(r.id)}
              className="flex flex-col gap-2 rounded-xl border bg-card p-4 text-left transition-shadow hover:ring-2 hover:ring-ring/30"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold">
                  <Gift className="size-4 text-muted-foreground" />
                  {name({ nameEn: r.titleEn, nameBn: r.titleBn }) || t("untitled")}
                </span>
                <Badge variant={r.status === "DRAFT" ? "outline" : "secondary"}>{t(r.status === "DRAFT" ? "draft" : "final")}</Badge>
              </div>
              <span className="text-sm text-muted-foreground">{label(r.month)}</span>
              <span className="text-sm tabular-nums">
                {t("summary", { count: r.totals.employees, total: money(r.totals.net) })}
                {Number(r.totals.due) > 0 && r.status === "FINAL" && <span className="text-rose-600"> · {t("due", { due: money(r.totals.due) })}</span>}
              </span>
            </button>
          ))}
        </div>
      </ListState>
      <NewBonusDialog open={adding} onClose={() => setAdding(false)} onCreated={(id) => setOpen(id)} />
    </div>
  );
}

/* A new bonus: its name, month, a share of basic pay or a set amount, and who gets it. */
function NewBonusDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (runId: string) => void }) {
  const t = useTranslations("school.payroll.bonus.form");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {open && <BonusForm onDone={onClose} onCreated={onCreated} />}
      </DialogContent>
    </Dialog>
  );
}

function BonusForm({ onDone, onCreated }: { onDone: () => void; onCreated: (runId: string) => void }) {
  const t = useTranslations("school.payroll.bonus.form");
  const tCommon = useTranslations("common");
  const name = useLocalizedName();
  const language = useSchoolLanguage();
  const describeError = useErrorMessage();
  const employees = useEmployees("ACTIVE");
  const prepare = usePrepareBonus();
  const [nameEn, setNameEn] = useState("");
  const [nameBn, setNameBn] = useState("");
  const [month, setMonth] = useState(() => monthOf(bangladeshDay(new Date().toISOString())));
  const [basis, setBasis] = useState<"PERCENT_OF_BASIC" | "FIXED">("PERCENT_OF_BASIC");
  const [value, setValue] = useState("100");
  const [everyone, setEveryone] = useState(true);
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const order = language === "BN" ? (["bn", "en"] as const) : (["en", "bn"] as const);

  const submit = () => {
    const amount = parseMoney(value);
    if (!(language === "BN" ? nameBn : nameEn).trim()) return setError(t("nameRequired"));
    if (!(amount > 0)) return setError(t("valueInvalid"));
    if (!everyone && chosen.length === 0) return setError(t("chooseEmployees"));
    setError(null);
    prepare.mutate(
      { nameEn: nameEn.trim() || null, nameBn: nameBn.trim() || null, month, basis, value: amount, ...(everyone ? {} : { employeeIds: chosen }) },
      {
        onSuccess: (d) => {
          toast.success(t("created", { count: d.totals.employees }));
          onDone();
          onCreated(d.run.id);
        },
        onError: (e) => setError(describeError(e)),
      },
    );
  };

  return (
    <div className="space-y-4">
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        {order.map((lang, i) => (
          <Field key={lang} label={t(lang === "en" ? "nameEn" : "nameBn")} htmlFor={`bonus-${lang}`} required={i === 0}>
            <Input
              id={`bonus-${lang}`}
              lang={lang}
              maxLength={100}
              placeholder={t(lang === "en" ? "nameEnPlaceholder" : "nameBnPlaceholder")}
              value={lang === "en" ? nameEn : nameBn}
              onChange={(e) => (lang === "en" ? setNameEn : setNameBn)(e.target.value)}
            />
          </Field>
        ))}
      </div>
      <Field label={t("month")} htmlFor="bonus-month" required hint={t("monthHint")}>
        <Input id="bonus-month" type="month" className="w-44" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      </Field>
      <div className="space-y-2">
        <span className="text-sm font-medium">{t("amount")}</span>
        <div className="flex flex-wrap items-center gap-3">
          {(["PERCENT_OF_BASIC", "FIXED"] as const).map((b) => (
            <label key={b} className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="radio" className="size-4 accent-primary" checked={basis === b} onChange={() => (setBasis(b), setValue(b === "FIXED" ? "" : "100"))} />
              {t(b === "FIXED" ? "fixed" : "percent")}
            </label>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Input inputMode="decimal" className="w-32" value={value} onChange={(e) => setValue(e.target.value)} aria-label={t("amount")} />
          <span className="text-sm text-muted-foreground">{t(basis === "FIXED" ? "fixedUnit" : "percentUnit")}</span>
        </div>
      </div>
      <div className="space-y-2">
        <span className="text-sm font-medium">{t("who")}</span>
        <div className="flex flex-wrap gap-4 text-sm">
          {[true, false].map((all) => (
            <label key={String(all)} className="flex cursor-pointer items-center gap-2">
              <input type="radio" className="size-4 accent-primary" checked={everyone === all} onChange={() => setEveryone(all)} />
              {t(all ? "everyone" : "some")}
            </label>
          ))}
        </div>
        {!everyone && (
          <div className="grid max-h-56 gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">
            {(employees.data ?? []).map((e) => (
              <label key={e.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={chosen.includes(e.id)}
                  onChange={(ev) => setChosen((ids) => (ev.target.checked ? [...ids, e.id] : ids.filter((id) => id !== e.id)))}
                />
                <span className="min-w-0 truncate">{name(e)}</span>
              </label>
            ))}
          </div>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={prepare.isPending}>
          {tCommon("cancel")}
        </Button>
        <Button onClick={submit} disabled={prepare.isPending}>
          {prepare.isPending ? t("saving") : t("save")}
        </Button>
      </DialogFooter>
    </div>
  );
}
