"use client";

import { MoreHorizontal, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/auth/AuthCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useLocalizedName } from "@/lib/i18n/names";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { useCreateSalaryHead, useDeleteSalaryHead, useSalaryHeads, useUpdateSalaryHead, type SalaryHead, type SalaryHeadKind } from "@/lib/school/payroll";
import { Field } from "../finance/formBits";
import { ListState, NameCell } from "../finance/shared";
import { useSchoolLanguage } from "../NameFields";

/** The school's own pay heads: allowances (house rent, medical) and deductions (tax, absence cut). */
export function HeadsTab({ canManage }: { canManage: boolean }) {
  const t = useTranslations("school.payroll.heads");
  const name = useLocalizedName();
  const describeError = useErrorMessage();
  const heads = useSalaryHeads();
  const update = useUpdateSalaryHead();
  const remove = useDeleteSalaryHead();
  const [editing, setEditing] = useState<{ head: SalaryHead | null; kind: SalaryHeadKind } | null>(null);
  const list = heads.data ?? [];
  const fail = (e: unknown) => toast.error(describeError(e));

  const group = (kind: SalaryHeadKind) => (
    <section className="space-y-2 rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">{t(kind === "ALLOWANCE" ? "allowances" : "deductions")}</h3>
          <p className="text-xs text-muted-foreground">{t(kind === "ALLOWANCE" ? "allowancesHint" : "deductionsHint")}</p>
        </div>
        {canManage && (
          <Button variant="outline" size="sm" onClick={() => setEditing({ head: null, kind })}>
            <Plus /> {t("add")}
          </Button>
        )}
      </div>
      <ul className="divide-y">
        {list.filter((h) => h.kind === kind).length === 0 && <li className="py-3 text-sm text-muted-foreground">{t("none")}</li>}
        {list
          .filter((h) => h.kind === kind)
          .map((h) => (
            <li key={h.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <NameCell record={h} />
              </div>
              <span className="text-xs text-muted-foreground">{t("usedBy", { count: h._count.items })}</span>
              {!h.isActive && <Badge variant="outline">{t("off")}</Badge>}
              {canManage && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-8" aria-label={t("actionsFor", { name: name(h) })}>
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onSelect={() => setEditing({ head: h, kind })}>
                      <Pencil /> {t("edit")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() =>
                        update.mutate(
                          { headId: h.id, body: { isActive: !h.isActive } },
                          { onSuccess: () => toast.success(t(h.isActive ? "turnedOff" : "turnedOn", { name: name(h) })), onError: fail },
                        )
                      }
                    >
                      <Power /> {t(h.isActive ? "turnOff" : "turnOn")}
                    </DropdownMenuItem>
                    {h._count.items === 0 && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => remove.mutate(h.id, { onSuccess: () => toast.success(t("deleted", { name: name(h) })), onError: fail })}
                        >
                          <Trash2 /> {t("delete")}
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
      </ul>
    </section>
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("description")}</p>
      <ListState isPending={heads.isPending} error={heads.error} onRetry={() => heads.refetch()} empty={null}>
        <div className="grid gap-4 lg:grid-cols-2">
          {group("ALLOWANCE")}
          {group("DEDUCTION")}
        </div>
      </ListState>
      <HeadDialog target={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function HeadDialog({ target, onClose }: { target: { head: SalaryHead | null; kind: SalaryHeadKind } | null; onClose: () => void }) {
  const t = useTranslations("school.payroll.heads.form");
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{target ? t(target.head ? "editTitle" : target.kind === "ALLOWANCE" ? "addAllowance" : "addDeduction") : ""}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {target && <HeadForm key={target.head?.id ?? target.kind} head={target.head} kind={target.kind} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function HeadForm({ head, kind, onDone }: { head: SalaryHead | null; kind: SalaryHeadKind; onDone: () => void }) {
  const t = useTranslations("school.payroll.heads.form");
  const tCommon = useTranslations("common");
  const language = useSchoolLanguage();
  const describeError = useErrorMessage();
  const create = useCreateSalaryHead();
  const update = useUpdateSalaryHead();
  const [nameEn, setNameEn] = useState(head?.nameEn ?? "");
  const [nameBn, setNameBn] = useState(head?.nameBn ?? "");
  const [error, setError] = useState<string | null>(null);
  const saving = create.isPending || update.isPending;
  const order = language === "BN" ? (["bn", "en"] as const) : (["en", "bn"] as const);

  const submit = () => {
    if (!(language === "BN" ? nameBn : nameEn).trim()) return setError(t("nameRequired"));
    setError(null);
    const body = { nameEn: nameEn.trim() || null, nameBn: nameBn.trim() || null };
    const done = { onSuccess: () => (toast.success(t("saved")), onDone()), onError: (e: unknown) => setError(describeError(e)) };
    if (head) update.mutate({ headId: head.id, body }, done);
    else create.mutate({ ...body, kind }, done);
  };

  return (
    <div className="space-y-4">
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        {order.map((lang, i) => (
          <Field key={lang} label={t(lang === "en" ? "nameEn" : "nameBn")} htmlFor={`head-${lang}`} required={i === 0}>
            <Input
              id={`head-${lang}`}
              lang={lang}
              autoFocus={i === 0}
              maxLength={100}
              placeholder={t(kind === "ALLOWANCE" ? `allowancePlaceholder.${lang}` : `deductionPlaceholder.${lang}`)}
              value={lang === "en" ? nameEn : nameBn}
              onChange={(e) => (lang === "en" ? setNameEn : setNameBn)(e.target.value)}
            />
          </Field>
        ))}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={saving}>
          {tCommon("cancel")}
        </Button>
        <Button onClick={submit} disabled={saving}>
          {saving ? t("saving") : t("save")}
        </Button>
      </DialogFooter>
    </div>
  );
}
