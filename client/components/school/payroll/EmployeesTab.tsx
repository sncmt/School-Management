"use client";

import { MoreHorizontal, Pencil, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/auth/AuthCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { bangladeshDay } from "@/lib/dates";
import { toAsciiDigits } from "@/lib/i18n/digits";
import { useLocalizedName } from "@/lib/i18n/names";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { useMoney } from "@/lib/school/finance";
import {
  useCreateEmployee,
  useDeleteEmployee,
  useEmployees,
  useImportStaff,
  useSalaryHeads,
  useStaffCandidates,
  useUpdateEmployee,
  type Employee,
  type EmployeeStatus,
  type SalaryPaymentMethod,
} from "@/lib/school/payroll";
import { localPhone } from "@/lib/school/students";
import { Field, parseMoney, TakaInput } from "../finance/formBits";
import { ListState, NameCell } from "../finance/shared";
import { useSchoolLanguage } from "../NameFields";

const ALL = "all";
const METHODS: SalaryPaymentMethod[] = ["CASH", "BANK", "MOBILE"];

/** Everyone the school pays: teachers and staff with a login, and people without one. */
export function EmployeesTab({ canManage }: { canManage: boolean }) {
  const t = useTranslations("school.payroll.employees");
  const tMethod = useTranslations("school.payroll.methods");
  const format = useFormatter();
  const name = useLocalizedName();
  const money = useMoney();
  const describeError = useErrorMessage();
  const [status, setStatus] = useState<EmployeeStatus | typeof ALL>("ACTIVE");
  const employees = useEmployees(status === ALL ? undefined : status);
  const remove = useDeleteEmployee();
  const [editing, setEditing] = useState<Employee | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium", timeZone: "UTC" });
  const list = employees.data ?? [];
  const monthly = list.filter((e) => e.status === "ACTIVE").reduce((s, e) => s + Number(e.net), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={status} onValueChange={(v) => setStatus(v as EmployeeStatus | typeof ALL)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ACTIVE">{t("active")}</SelectItem>
              <SelectItem value="INACTIVE">{t("inactive")}</SelectItem>
              <SelectItem value={ALL}>{t("all")}</SelectItem>
            </SelectContent>
          </Select>
          {status === "ACTIVE" && list.length > 0 && (
            <span className="text-sm text-muted-foreground">{t("monthly", { count: list.length, total: money(monthly) })}</span>
          )}
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setImporting(true)}>
              <Users /> {t("import")}
            </Button>
            <Button onClick={() => setEditing("new")}>
              <Plus /> {t("add")}
            </Button>
          </div>
        )}
      </div>

      <ListState isPending={employees.isPending} error={employees.error} onRetry={() => employees.refetch()} empty={list.length === 0 ? t("empty") : null}>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">{t("columns.no")}</TableHead>
                <TableHead>{t("columns.name")}</TableHead>
                <TableHead>{t("columns.joined")}</TableHead>
                <TableHead>{t("columns.paidBy")}</TableHead>
                <TableHead className="text-right">{t("columns.basic")}</TableHead>
                <TableHead className="text-right">{t("columns.net")}</TableHead>
                {canManage && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((e) => (
                <TableRow key={e.id} className={e.status === "INACTIVE" ? "opacity-60" : undefined}>
                  <TableCell className="tabular-nums text-muted-foreground">{e.employeeNo}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <NameCell record={e} />
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {e.designation && <span>{e.designation}</span>}
                      {e.login && <Badge variant="secondary">{t(e.login === "TEACHER" ? "teacher" : "staff")}</Badge>}
                      {e.status === "INACTIVE" && <Badge variant="outline">{t("left", { date: e.leftAt ? day(e.leftAt) : "" })}</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">{day(e.joiningDate)}</TableCell>
                  <TableCell className="text-sm">
                    {tMethod(e.paymentMethod)}
                    {e.paymentMethod !== "CASH" && e.accountNo && <div className="text-xs text-muted-foreground">{[e.bankName, e.accountNo].filter(Boolean).join(" · ")}</div>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{money(e.basicSalary)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{money(e.net)}</TableCell>
                  {canManage && (
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-8" aria-label={t("actionsFor", { name: name(e) })}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onSelect={() => setEditing(e)}>
                            <Pencil /> {t("edit")}
                          </DropdownMenuItem>
                          {!e.hasPayslips && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() =>
                                  remove.mutate(e.id, { onSuccess: () => toast.success(t("deleted", { name: name(e) })), onError: (err) => toast.error(describeError(err)) })
                                }
                              >
                                <Trash2 /> {t("delete")}
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListState>

      <EmployeeDialog employee={editing} onClose={() => setEditing(null)} />
      <ImportStaffDialog open={importing} onClose={() => setImporting(false)} />
    </div>
  );
}

// ------------------------------------------------------------------ dialog

function EmployeeDialog({ employee, onClose }: { employee: Employee | "new" | null; onClose: () => void }) {
  const t = useTranslations("school.payroll.employees.form");
  const name = useLocalizedName();
  return (
    <Dialog open={!!employee} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{employee === "new" ? t("addTitle") : employee ? t("editTitle", { name: name(employee) }) : ""}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {employee && <EmployeeForm key={employee === "new" ? "new" : employee.id} employee={employee === "new" ? null : employee} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function EmployeeForm({ employee, onDone }: { employee: Employee | null; onDone: () => void }) {
  const t = useTranslations("school.payroll.employees.form");
  const tMethod = useTranslations("school.payroll.methods");
  const tCommon = useTranslations("common");
  const name = useLocalizedName();
  const money = useMoney();
  const language = useSchoolLanguage();
  const describeError = useErrorMessage();
  const heads = useSalaryHeads();
  const create = useCreateEmployee();
  const update = useUpdateEmployee();
  const saving = create.isPending || update.isPending;
  const today = bangladeshDay(new Date().toISOString());
  const [f, setF] = useState({
    nameEn: employee?.nameEn ?? "",
    nameBn: employee?.nameBn ?? "",
    designation: employee?.designation ?? "",
    phone: localPhone(employee?.phone ?? null),
    joiningDate: employee ? employee.joiningDate.slice(0, 10) : today,
    paymentMethod: employee?.paymentMethod ?? ("CASH" as SalaryPaymentMethod),
    bankName: employee?.bankName ?? "",
    accountNo: employee?.accountNo ?? "",
    basicSalary: employee ? String(Number(employee.basicSalary)) : "",
    note: employee?.note ?? "",
    status: employee?.status ?? ("ACTIVE" as EmployeeStatus),
    leftAt: employee?.leftAt?.slice(0, 10) ?? "",
  });
  // each head's amount, "" = none
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries((employee?.items ?? []).map((i) => [i.headId, String(Number(i.amount))])),
  );
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<typeof f>) => setF((x) => ({ ...x, ...change }));
  // heads in use, plus any turned-off head this employee still has
  const shown = (heads.data ?? []).filter((h) => h.isActive || amounts[h.id]);
  const num = (v: string) => (v.trim() === "" ? 0 : parseMoney(v));
  const allowances = shown.filter((h) => h.kind === "ALLOWANCE").reduce((s, h) => s + (num(amounts[h.id] ?? "") || 0), 0);
  const cuts = shown.filter((h) => h.kind === "DEDUCTION").reduce((s, h) => s + (num(amounts[h.id] ?? "") || 0), 0);
  const gross = (num(f.basicSalary) || 0) + allowances;
  const order = language === "BN" ? (["nameBn", "nameEn"] as const) : (["nameEn", "nameBn"] as const);

  const submit = () => {
    if (!f[order[0]].trim()) return setError(t("nameRequired"));
    if (Number.isNaN(num(f.basicSalary)) || shown.some((h) => Number.isNaN(num(amounts[h.id] ?? "")))) return setError(t("amountInvalid"));
    if (cuts > gross) return setError(t("tooMuchCut"));
    setError(null);
    const body = {
      nameEn: f.nameEn.trim() || null,
      nameBn: f.nameBn.trim() || null,
      designation: f.designation.trim() || null,
      phone: toAsciiDigits(f.phone.trim()) || null,
      joiningDate: f.joiningDate,
      paymentMethod: f.paymentMethod,
      bankName: f.paymentMethod === "CASH" ? null : f.bankName.trim() || null,
      accountNo: f.paymentMethod === "CASH" ? null : f.accountNo.trim() || null,
      basicSalary: num(f.basicSalary),
      items: shown.map((h) => ({ headId: h.id, amount: num(amounts[h.id] ?? "") })).filter((i) => i.amount > 0),
      note: f.note.trim() || null,
    };
    const done = { onSuccess: () => (toast.success(t(employee ? "updated" : "added", { name: name(body) })), onDone()), onError: (e: unknown) => setError(describeError(e)) };
    if (employee) {
      update.mutate(
        { employeeId: employee.id, body: { ...body, status: f.status, leftAt: f.status === "INACTIVE" ? f.leftAt || today : null } },
        done,
      );
    } else create.mutate(body, done);
  };

  const headInputs = (kind: "ALLOWANCE" | "DEDUCTION") => {
    const list = shown.filter((h) => h.kind === kind);
    if (list.length === 0) return null;
    return (
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">{t(kind === "ALLOWANCE" ? "allowances" : "deductions")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((h) => (
            <Field key={h.id} label={name(h)} htmlFor={`head-${h.id}`}>
              <TakaInput id={`head-${h.id}`} value={amounts[h.id] ?? ""} onChange={(v) => setAmounts((a) => ({ ...a, [h.id]: v }))} />
            </Field>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        {order.map((field, i) => (
          <Field key={field} label={t(field)} htmlFor={`emp-${field}`} required={i === 0}>
            <Input id={`emp-${field}`} lang={field === "nameBn" ? "bn" : "en"} maxLength={150} value={f[field]} onChange={(e) => set({ [field]: e.target.value })} />
          </Field>
        ))}
        <Field label={t("designation")} htmlFor="emp-designation">
          <Input id="emp-designation" maxLength={100} placeholder={t("designationPlaceholder")} value={f.designation} onChange={(e) => set({ designation: e.target.value })} />
        </Field>
        <Field label={t("phone")} htmlFor="emp-phone">
          <Input id="emp-phone" type="tel" inputMode="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label={t("joiningDate")} htmlFor="emp-joined" required>
          <Input id="emp-joined" type="date" className="w-44" value={f.joiningDate} onChange={(e) => set({ joiningDate: e.target.value })} />
        </Field>
        {employee && (
          <Field label={t("status")} hint={f.status === "INACTIVE" ? t("statusHint") : undefined}>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={f.status} onValueChange={(v) => set({ status: v as EmployeeStatus })}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">{t("statusActive")}</SelectItem>
                  <SelectItem value="INACTIVE">{t("statusLeft")}</SelectItem>
                </SelectContent>
              </Select>
              {f.status === "INACTIVE" && (
                <Input type="date" aria-label={t("leftAt")} className="w-40" value={f.leftAt || today} onChange={(e) => set({ leftAt: e.target.value })} />
              )}
            </div>
          </Field>
        )}
      </div>

      <div className="space-y-3 border-t pt-4">
        <h3 className="text-sm font-semibold">{t("payment")}</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t("paymentMethod")}>
            <Select value={f.paymentMethod} onValueChange={(v) => set({ paymentMethod: v as SalaryPaymentMethod })}>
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
          {f.paymentMethod !== "CASH" && (
            <>
              <Field label={t(f.paymentMethod === "BANK" ? "bankName" : "mobileService")} htmlFor="emp-bank">
                <Input id="emp-bank" maxLength={100} value={f.bankName} onChange={(e) => set({ bankName: e.target.value })} />
              </Field>
              <Field label={t(f.paymentMethod === "BANK" ? "accountNo" : "mobileNo")} htmlFor="emp-account">
                <Input id="emp-account" maxLength={50} value={f.accountNo} onChange={(e) => set({ accountNo: e.target.value })} />
              </Field>
            </>
          )}
        </div>
      </div>

      <div className="space-y-4 border-t pt-4">
        <Field label={t("basicSalary")} htmlFor="emp-basic" required hint={t("basicHint")}>
          <TakaInput id="emp-basic" value={f.basicSalary} onChange={(v) => set({ basicSalary: v })} />
        </Field>
        {headInputs("ALLOWANCE")}
        {headInputs("DEDUCTION")}
        {(heads.data ?? []).length === 0 && <p className="text-xs text-muted-foreground">{t("noHeads")}</p>}
        <div className="flex flex-wrap justify-end gap-x-5 gap-y-1 rounded-md bg-muted px-3 py-2 text-sm tabular-nums">
          <span>{t("grossIs", { amount: money(gross) })}</span>
          <span>{t("cutsAre", { amount: money(cuts) })}</span>
          <span className="font-semibold">{t("netIs", { amount: money(gross - cuts) })}</span>
        </div>
      </div>

      <Field label={t("note")} htmlFor="emp-note">
        <Textarea id="emp-note" rows={2} maxLength={300} value={f.note} onChange={(e) => set({ note: e.target.value })} />
      </Field>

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

// ------------------------------------------------------------------ import

/* Teachers and staff with a login, put on payroll at once (their pay is set afterwards). */
function ImportStaffDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("school.payroll.employees.importDialog");
  const tCommon = useTranslations("common");
  const name = useLocalizedName();
  const describeError = useErrorMessage();
  const candidates = useStaffCandidates(open);
  const importStaff = useImportStaff();
  const [chosen, setChosen] = useState<string[]>([]);
  const list = candidates.data ?? [];
  const close = () => {
    setChosen([]);
    onClose();
  };
  const submit = () =>
    importStaff.mutate(chosen, {
      onSuccess: (r) => (toast.success(t("done", { count: r.imported })), close()),
      onError: (e) => toast.error(describeError(e)),
    });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <ListState isPending={candidates.isPending} error={candidates.error} onRetry={() => candidates.refetch()} empty={list.length === 0 ? t("none") : null}>
          <div className="space-y-2">
            <div className="flex justify-end gap-1">
              <Button type="button" variant="ghost" size="sm" onClick={() => setChosen(list.map((c) => c.membershipId))}>
                {t("selectAll")}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setChosen([])}>
                {t("clear")}
              </Button>
            </div>
            <div className="max-h-80 space-y-1 overflow-y-auto rounded-md border p-2">
              {list.map((c) => (
                <label key={c.membershipId} className="flex cursor-pointer items-center gap-3 rounded px-2 py-1.5 hover:bg-muted">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={chosen.includes(c.membershipId)}
                    onChange={(e) => setChosen((ids) => (e.target.checked ? [...ids, c.membershipId] : ids.filter((id) => id !== c.membershipId)))}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{name(c)}</span>
                    <span className="block text-xs text-muted-foreground">{[t(c.kind === "TEACHER" ? "teacher" : "staff"), c.designation].filter(Boolean).join(" · ")}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{t("hint")}</p>
          </div>
        </ListState>
        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={importStaff.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button onClick={submit} disabled={importStaff.isPending || chosen.length === 0}>
            <UserPlus /> {importStaff.isPending ? t("saving") : t("save", { count: chosen.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
