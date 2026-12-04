import { z } from "zod";
import { EmployeeStatus, SalaryHeadKind, SalaryPaymentMethod } from "../../../../generated/prisma/enums";
import { idSchema, moneyOrZeroSchema, moneySchema } from "../../shared/financeSchemas";
import { schoolLanguageNames } from "../../shared/names";
import { dateOnlySchema, todayInBangladesh } from "../../shared/scheduleSchemas";
import { bdPhoneSchema } from "../../utils/identity";

// forms send "" for a blank optional field: null on an update, left out on a create
const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const text = (max: number) => z.preprocess(blankToNull, z.string().trim().max(max).nullable().optional());
const uniqueIds = (ids: string[]) => new Set(ids).size === ids.length;

/** "YYYY-MM": a salary's month. */
export const monthKeySchema = z
  .string({ error: "Month is required!" })
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use the month format YYYY-MM");

// a payment can't be dated in the future (Bangladesh calendar day)
const paidOn = dateOnlySchema.refine((d) => d.getTime() <= todayInBangladesh().getTime(), "The date cannot be in the future");

// ------------------------------------------------------------------- heads

const createHead = z.strictObject({
  ...schoolLanguageNames(100),
  kind: z.enum(SalaryHeadKind),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

const updateHead = z
  .strictObject({
    ...schoolLanguageNames(100),
    sortOrder: z.number().int().min(0).max(999).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

// --------------------------------------------------------------- employees

const salaryItem = z.strictObject({ headId: idSchema("Salary head"), amount: moneyOrZeroSchema });
const salaryItems = z
  .array(salaryItem)
  .max(40)
  .refine((items) => uniqueIds(items.map((i) => i.headId)), "A salary head is listed twice");

const employeeFields = {
  ...schoolLanguageNames(150),
  designation: text(100),
  phone: z.preprocess(blankToNull, bdPhoneSchema.nullable().optional()),
  paymentMethod: z.enum(SalaryPaymentMethod).optional(),
  bankName: text(100),
  accountNo: text(50),
  note: text(300),
};

const createEmployee = z.strictObject({
  ...employeeFields,
  joiningDate: dateOnlySchema,
  basicSalary: moneyOrZeroSchema,
  // the standing allowances and deductions (the whole set)
  items: salaryItems.default([]),
});

// missing = leave as it is; items given = the whole new set
const updateEmployee = z
  .strictObject({
    ...employeeFields,
    joiningDate: dateOnlySchema.optional(),
    basicSalary: moneyOrZeroSchema.optional(),
    items: salaryItems.optional(),
    status: z.enum(EmployeeStatus).optional(),
    // the last working day; null clears it
    leftAt: dateOnlySchema.nullable().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

/* Teachers and staff with a login, made employees at once (their names, phone and designation copied). */
const importStaff = z.strictObject({
  membershipIds: z.array(idSchema("Staff member")).min(1, "Choose at least one person").max(500).refine(uniqueIds, "A person is listed twice"),
});

const listEmployeesQuery = z.object({ status: z.enum(EmployeeStatus).optional() });

// -------------------------------------------------------------------- runs

const prepareSalary = z.strictObject({ month: monthKeySchema });

/*
 * A festival bonus: a share of each employee's basic pay (100 = one month's basic) or a set
 * amount each, for every working employee or the ones listed.
 */
const prepareBonus = z
  .strictObject({
    month: monthKeySchema,
    ...schoolLanguageNames(100),
    basis: z.enum(["PERCENT_OF_BASIC", "FIXED"]),
    value: z.number({ error: "Bonus amount is required!" }).positive("Bonus must be more than zero").max(9_999_999),
    employeeIds: z.array(idSchema("Employee")).max(1000).refine(uniqueIds, "An employee is listed twice").optional(),
  })
  .refine((d) => d.basis !== "PERCENT_OF_BASIC" || d.value <= 1000, { message: "At most 1000% of basic", path: ["value"] });

const listRunsQuery = z.object({
  kind: z.enum(["SALARY", "BONUS"]).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

/* A payslip edited while its run is a draft: basic, and the whole set of lines. */
const payslipLine = z.strictObject({
  // a head's line keeps its head; a one-off addition or cut has none
  headId: idSchema("Salary head").nullable().optional(),
  ...schoolLanguageNames(100),
  kind: z.enum(SalaryHeadKind),
  // a number, or the "1500.00" a payslip's lines carry
  amount: z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v), moneyOrZeroSchema),
  note: text(200),
});

const updatePayslip = z
  .strictObject({
    basic: moneyOrZeroSchema.optional(),
    lines: z.array(payslipLine).max(60).optional(),
  })
  .refine((d) => d.basic !== undefined || d.lines !== undefined, { message: "Provide basic pay or lines" });

// ---------------------------------------------------------------- payments

const paymentFields = {
  fundId: idSchema("Fund"),
  paidOn,
  method: z.enum(SalaryPaymentMethod),
  reference: text(100),
};

const pay = z.strictObject({ ...paymentFields, amount: moneySchema });

// everything still due in the run, from one fund
const payAll = z.strictObject(paymentFields);

const cancelPayment = z.strictObject({
  reason: z.string({ error: "Reason is required!" }).trim().min(3, "Give a reason").max(300),
});

const listPaymentsQuery = z.object({
  from: dateOnlySchema.optional(),
  to: dateOnlySchema.optional(),
  runId: z.string().trim().min(1).optional(),
  employeeId: z.string().trim().min(1).optional(),
  includeCancelled: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

// ------------------------------------------------------------------ params

const headIdParams = z.object({ headId: idSchema("Salary head id") });
const employeeIdParams = z.object({ employeeId: idSchema("Employee id") });
const runIdParams = z.object({ runId: idSchema("Payroll id") });
const payslipIdParams = z.object({ payslipId: idSchema("Payslip id") });
const paymentIdParams = z.object({ paymentId: idSchema("Payment id") });

export const PayrollValidation = {
  createHead,
  updateHead,
  createEmployee,
  updateEmployee,
  importStaff,
  listEmployeesQuery,
  prepareSalary,
  prepareBonus,
  listRunsQuery,
  updatePayslip,
  pay,
  payAll,
  cancelPayment,
  listPaymentsQuery,
  headIdParams,
  employeeIdParams,
  runIdParams,
  payslipIdParams,
  paymentIdParams,
};

export type CreateHeadPayload = z.infer<typeof createHead>;
export type UpdateHeadPayload = z.infer<typeof updateHead>;
export type CreateEmployeePayload = z.infer<typeof createEmployee>;
export type UpdateEmployeePayload = z.infer<typeof updateEmployee>;
export type ImportStaffPayload = z.infer<typeof importStaff>;
export type ListEmployeesQuery = z.infer<typeof listEmployeesQuery>;
export type PrepareSalaryPayload = z.infer<typeof prepareSalary>;
export type PrepareBonusPayload = z.infer<typeof prepareBonus>;
export type ListRunsQuery = z.infer<typeof listRunsQuery>;
export type UpdatePayslipPayload = z.infer<typeof updatePayslip>;
export type PayPayload = z.infer<typeof pay>;
export type PayAllPayload = z.infer<typeof payAll>;
export type CancelPaymentPayload = z.infer<typeof cancelPayment>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuery>;
