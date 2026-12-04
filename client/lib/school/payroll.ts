"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/api/httpClient";
import type { ApiResponse } from "@/lib/api/types";

// Mirrors server/src/app/modules/payroll. Decimals arrive as strings ("1500.00").

export type SalaryHeadKind = "ALLOWANCE" | "DEDUCTION";
export type EmployeeStatus = "ACTIVE" | "INACTIVE";
export type SalaryPaymentMethod = "CASH" | "BANK" | "MOBILE";
export type PayrollRunKind = "SALARY" | "BONUS";
export type PayrollRunStatus = "DRAFT" | "FINAL";
type Names = { nameEn: string | null; nameBn: string | null };

export type SalaryHead = Names & {
  id: string;
  kind: SalaryHeadKind;
  sortOrder: number;
  isActive: boolean;
  // employees with this head in their pay
  _count: { items: number };
};

export type Employee = Names & {
  id: string;
  employeeNo: string;
  designation: string | null;
  phone: string | null;
  joiningDate: string;
  leftAt: string | null;
  status: EmployeeStatus;
  paymentMethod: SalaryPaymentMethod;
  bankName: string | null;
  accountNo: string | null;
  basicSalary: string;
  note: string | null;
  items: { headId: string; amount: string; head: Names & { kind: SalaryHeadKind; isActive: boolean; sortOrder: number } }[];
  // has a login: a teacher or staff member; null: on payroll only
  login: "TEACHER" | "STAFF" | null;
  hasPayslips: boolean;
  gross: string;
  net: string;
};

export type StaffCandidate = Names & {
  membershipId: string;
  kind: "TEACHER" | "STAFF";
  designation: string | null;
  phone: string | null;
  joiningDate: string;
};

export type EmployeeBody = {
  nameEn: string | null;
  nameBn: string | null;
  designation: string | null;
  phone: string | null;
  joiningDate: string;
  paymentMethod: SalaryPaymentMethod;
  bankName: string | null;
  accountNo: string | null;
  basicSalary: number;
  items: { headId: string; amount: number }[];
  note: string | null;
};

export type RunTotals = { employees: number; gross: string; deductions: string; net: string; paid: string; due: string };

export type PayrollRun = {
  id: string;
  kind: PayrollRunKind;
  month: string; // "YYYY-MM"
  titleEn: string | null;
  titleBn: string | null;
  status: PayrollRunStatus;
  finalizedAt: string | null;
  note: string | null;
  createdAt: string;
};

export type PayslipLine = Names & {
  headId?: string | null;
  kind: SalaryHeadKind;
  amount: string;
  note?: string | null;
};

export type Payslip = Names & {
  id: string;
  employeeId: string;
  designation: string | null;
  basic: string;
  lines: PayslipLine[];
  gross: string;
  deductions: string;
  net: string;
  paid: string;
  due: string;
  absentDays: number | null;
  employee: { employeeNo: string; paymentMethod: SalaryPaymentMethod; bankName: string | null; accountNo: string | null; status: EmployeeStatus };
};

export type PrintSchool = Names & { logo: string | null; address: string | null; phone: string | null; email: string | null; language: "EN" | "BN" };

export type RunColumn = Names & { key: string; kind: SalaryHeadKind };

export type RunDetail = { run: PayrollRun; columns: RunColumn[]; payslips: Payslip[]; totals: RunTotals; school: PrintSchool | null };

export type SalaryPayment = {
  id: string;
  voucherNo: string;
  amount: string;
  paidOn: string;
  method: SalaryPaymentMethod;
  reference: string | null;
  fundId: string;
  fund: (Names & { id: string }) | null;
  cancelledAt: string | null;
  cancelReason: string | null;
};

export type PayslipDetail = Payslip & { run: PayrollRun; payments: SalaryPayment[]; school: PrintSchool | null };

export type PaymentRow = SalaryPayment & {
  payslip: Names & {
    id: string;
    designation: string | null;
    employee: { employeeNo: string };
    run: Pick<PayrollRun, "id" | "kind" | "month" | "titleEn" | "titleBn">;
  };
};

export type PaymentsQuery = { from?: string; to?: string; runId?: string; includeCancelled?: boolean; page?: number; limit?: number };

export type PayBody = { fundId: string; paidOn: string; method: SalaryPaymentMethod; reference?: string | null };

// --------------------------------------------------------------------- api

const base = "/payroll";
const data = <T,>(r: { data: ApiResponse<T> }) => r.data.data;

export const payrollApi = {
  heads: async () => data(await httpClient.get<ApiResponse<SalaryHead[]>>(`${base}/heads`)),
  createHead: async (body: Names & { kind: SalaryHeadKind; sortOrder?: number }) => data(await httpClient.post<ApiResponse<SalaryHead>>(`${base}/heads`, body)),
  updateHead: async ({ headId, body }: { headId: string; body: Partial<Names> & { sortOrder?: number; isActive?: boolean } }) =>
    data(await httpClient.patch<ApiResponse<SalaryHead>>(`${base}/heads/${headId}`, body)),
  deleteHead: async (headId: string) => data(await httpClient.delete<ApiResponse<{ id: string }>>(`${base}/heads/${headId}`)),

  employees: async (status?: EmployeeStatus) => data(await httpClient.get<ApiResponse<Employee[]>>(`${base}/employees`, { params: { status } })),
  candidates: async () => data(await httpClient.get<ApiResponse<StaffCandidate[]>>(`${base}/employees/candidates`)),
  importStaff: async (membershipIds: string[]) => data(await httpClient.post<ApiResponse<{ imported: number }>>(`${base}/employees/import`, { membershipIds })),
  createEmployee: async (body: EmployeeBody) => data(await httpClient.post<ApiResponse<Employee>>(`${base}/employees`, body)),
  updateEmployee: async ({ employeeId, body }: { employeeId: string; body: Partial<EmployeeBody> & { status?: EmployeeStatus; leftAt?: string | null } }) =>
    data(await httpClient.patch<ApiResponse<Employee>>(`${base}/employees/${employeeId}`, body)),
  deleteEmployee: async (employeeId: string) => data(await httpClient.delete<ApiResponse<{ id: string }>>(`${base}/employees/${employeeId}`)),

  runs: async (kind?: PayrollRunKind) =>
    data(await httpClient.get<ApiResponse<(PayrollRun & { totals: RunTotals })[]>>(`${base}/runs`, { params: { kind } })),
  run: async (runId: string) => data(await httpClient.get<ApiResponse<RunDetail>>(`${base}/runs/${runId}`)),
  prepareSalary: async (month: string) => data(await httpClient.post<ApiResponse<RunDetail>>(`${base}/runs/salary`, { month })),
  prepareBonus: async (body: Names & { month: string; basis: "PERCENT_OF_BASIC" | "FIXED"; value: number; employeeIds?: string[] }) =>
    data(await httpClient.post<ApiResponse<RunDetail>>(`${base}/runs/bonus`, body)),
  refreshRun: async (runId: string) => data(await httpClient.post<ApiResponse<RunDetail>>(`${base}/runs/${runId}/refresh`)),
  finalizeRun: async (runId: string) => data(await httpClient.post<ApiResponse<RunDetail>>(`${base}/runs/${runId}/finalize`)),
  reopenRun: async (runId: string) => data(await httpClient.post<ApiResponse<RunDetail>>(`${base}/runs/${runId}/reopen`)),
  deleteRun: async (runId: string) => data(await httpClient.delete<ApiResponse<{ id: string }>>(`${base}/runs/${runId}`)),
  payAll: async ({ runId, body }: { runId: string; body: PayBody }) =>
    data(await httpClient.post<ApiResponse<{ paid: number; total: string; run: RunDetail }>>(`${base}/runs/${runId}/pay-all`, body)),

  payslip: async (payslipId: string) => data(await httpClient.get<ApiResponse<PayslipDetail>>(`${base}/payslips/${payslipId}`)),
  updatePayslip: async ({ payslipId, body }: { payslipId: string; body: { basic?: number; lines?: (Omit<PayslipLine, "amount"> & { amount: number })[] } }) =>
    data(await httpClient.patch<ApiResponse<PayslipDetail>>(`${base}/payslips/${payslipId}`, body)),
  removePayslip: async (payslipId: string) => data(await httpClient.delete<ApiResponse<{ id: string }>>(`${base}/payslips/${payslipId}`)),
  pay: async ({ payslipId, body }: { payslipId: string; body: PayBody & { amount: number } }) =>
    data(await httpClient.post<ApiResponse<{ payment: SalaryPayment; payslip: PayslipDetail }>>(`${base}/payslips/${payslipId}/pay`, body)),

  payments: async (query: PaymentsQuery) =>
    data(
      await httpClient.get<ApiResponse<{ items: PaymentRow[]; meta: { page: number; limit: number; total: number }; totalPaid: string }>>(`${base}/payments`, {
        params: { ...query, includeCancelled: query.includeCancelled ? "true" : undefined },
      }),
    ),
  cancelPayment: async ({ paymentId, reason }: { paymentId: string; reason: string }) =>
    data(await httpClient.post<ApiResponse<{ id: string }>>(`${base}/payments/${paymentId}/cancel`, { reason })),
};

// ------------------------------------------------------------------- hooks

export const payrollKey = ["school", "payroll"] as const;

export const useSalaryHeads = () => useQuery({ queryKey: [...payrollKey, "heads"], queryFn: payrollApi.heads });
export const useEmployees = (status?: EmployeeStatus) =>
  useQuery({ queryKey: [...payrollKey, "employees", status], queryFn: () => payrollApi.employees(status), placeholderData: keepPreviousData });
export const useStaffCandidates = (enabled: boolean) =>
  useQuery({ queryKey: [...payrollKey, "candidates"], queryFn: payrollApi.candidates, enabled });
export const usePayrollRuns = (kind?: PayrollRunKind) => useQuery({ queryKey: [...payrollKey, "runs", kind], queryFn: () => payrollApi.runs(kind) });
export const usePayrollRun = (runId: string | undefined) =>
  useQuery({ queryKey: [...payrollKey, "run", runId], queryFn: () => payrollApi.run(runId!), enabled: !!runId });
export const usePayslip = (payslipId: string | undefined) =>
  useQuery({ queryKey: [...payrollKey, "payslip", payslipId], queryFn: () => payrollApi.payslip(payslipId!), enabled: !!payslipId });
export const useSalaryPayments = (query: PaymentsQuery) =>
  useQuery({ queryKey: [...payrollKey, "payments", query], queryFn: () => payrollApi.payments(query), placeholderData: keepPreviousData });

/* A change to payroll; money ones move fund balances too, so finance is refreshed as well. */
const usePayrollMutation = <TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>, money = false) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: payrollKey });
      if (money) queryClient.invalidateQueries({ queryKey: ["school", "finance"] });
    },
  });
};

export const useCreateSalaryHead = () => usePayrollMutation(payrollApi.createHead);
export const useUpdateSalaryHead = () => usePayrollMutation(payrollApi.updateHead);
export const useDeleteSalaryHead = () => usePayrollMutation(payrollApi.deleteHead);
export const useCreateEmployee = () => usePayrollMutation(payrollApi.createEmployee);
export const useUpdateEmployee = () => usePayrollMutation(payrollApi.updateEmployee);
export const useDeleteEmployee = () => usePayrollMutation(payrollApi.deleteEmployee);
export const useImportStaff = () => usePayrollMutation(payrollApi.importStaff);
export const usePrepareSalary = () => usePayrollMutation(payrollApi.prepareSalary);
export const usePrepareBonus = () => usePayrollMutation(payrollApi.prepareBonus);
export const useRefreshRun = () => usePayrollMutation(payrollApi.refreshRun);
export const useFinalizeRun = () => usePayrollMutation(payrollApi.finalizeRun);
export const useReopenRun = () => usePayrollMutation(payrollApi.reopenRun);
export const useDeleteRun = () => usePayrollMutation(payrollApi.deleteRun);
export const useUpdatePayslip = () => usePayrollMutation(payrollApi.updatePayslip);
export const useRemovePayslip = () => usePayrollMutation(payrollApi.removePayslip);
export const usePaySalary = () => usePayrollMutation(payrollApi.pay, true);
export const usePayAll = () => usePayrollMutation(payrollApi.payAll, true);
export const useCancelSalaryPayment = () => usePayrollMutation(payrollApi.cancelPayment, true);

/** "2026-11" for a date (Bangladesh calendar). */
export const monthOf = (day: string) => day.slice(0, 7);
