import httpStatus from "http-status";
import { Prisma } from "../../../../generated/prisma/client";
import type { SalaryHeadKind } from "../../../../generated/prisma/enums";
import { prisma } from "../../../../lib/prisma";
import { AppError } from "../../errorHandler/AppError";
import { writeAuditLog } from "../../shared/auditLog";
import { assertSchoolLanguageName, displayName, isBangla } from "../../shared/names";
import { dayKey, todayInBangladesh } from "../../shared/scheduleSchemas";
import { fileUrl } from "../../shared/storage";
import { getFundBalance, lockFund } from "../fund/fund.ledger";
import type {
  CancelPaymentPayload,
  CreateEmployeePayload,
  CreateHeadPayload,
  ImportStaffPayload,
  ListEmployeesQuery,
  ListPaymentsQuery,
  ListRunsQuery,
  PayAllPayload,
  PayPayload,
  PrepareBonusPayload,
  PrepareSalaryPayload,
  UpdateEmployeePayload,
  UpdateHeadPayload,
  UpdatePayslipPayload,
} from "./payroll.validation";

/*
 * Payroll: the school's employees and their standing pay (basic + its own allowance and
 * deduction heads), and runs: a month's salary or a festival bonus. A run copies each
 * employee's pay into a payslip, edited while the run is a DRAFT; once FINAL it is paid,
 * in parts if need be. Each payment is an EXPENSE row of the fund ledger (source SALARY);
 * cancelling one (the super admin) writes the opposite row, like a voided expense.
 */

type Db = Prisma.TransactionClient | typeof prisma;
type Tx = Prisma.TransactionClient;
type Auth = NonNullable<Express.Request["auth"]>;

const ZERO = new Prisma.Decimal(0);
const TX = { maxWait: 10_000, timeout: 60_000 };
type MoneyValue = Prisma.Decimal | number | string;
const dec = (v: MoneyValue) => new Prisma.Decimal(v);

/** One line of a payslip: a head's allowance or deduction, or a one-off one. */
export type PayslipLine = {
  headId?: string | null;
  nameEn: string | null;
  nameBn: string | null;
  kind: SalaryHeadKind;
  amount: string;
  note?: string | null;
};

// ----------------------------------------------------------------- helpers

/* The first and last day of a "YYYY-MM" month (midnight UTC, like DATE columns). */
const monthBounds = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 0)) };
};

/* Gross (basic + allowances), deductions and net of a payslip; a net below zero is refused. */
const totals = (basic: MoneyValue, lines: PayslipLine[]) => {
  const allowances = lines.filter((l) => l.kind === "ALLOWANCE").reduce((s, l) => s.plus(l.amount), ZERO);
  const deductions = lines.filter((l) => l.kind === "DEDUCTION").reduce((s, l) => s.plus(l.amount), ZERO);
  const gross = dec(basic).plus(allowances);
  const net = gross.minus(deductions);
  if (net.lt(0)) throw new AppError("The deductions can't be more than the pay", httpStatus.BAD_REQUEST);
  return { gross, deductions, net };
};

/* "E0012": the next employee number of the school (a number already taken is skipped). */
const nextEmployeeNo = async (tx: Tx, schoolId: string) => {
  for (let i = 0; i < 50; i++) {
    const seq = await tx.schoolSequence.upsert({
      where: { schoolId_key: { schoolId, key: "employee" } },
      update: { value: { increment: 1 } },
      create: { schoolId, key: "employee", value: 1 },
    });
    const no = `E${String(seq.value).padStart(4, "0")}`;
    const taken = await tx.employee.findUnique({ where: { schoolId_employeeNo: { schoolId, employeeNo: no } }, select: { id: true } });
    if (!taken) return no;
  }
  throw new AppError("Could not give an employee number. Try again", httpStatus.INTERNAL_SERVER_ERROR);
};

/* "2026-000041": the next salary voucher of the year (in Bangladesh) the money is paid. */
const nextVoucherNo = async (tx: Tx, schoolId: string, paidOn: Date) => {
  const year = paidOn.getUTCFullYear();
  const seq = await tx.schoolSequence.upsert({
    where: { schoolId_key: { schoolId, key: `salary:${year}` } },
    update: { value: { increment: 1 } },
    create: { schoolId, key: `salary:${year}`, value: 1 },
  });
  return `${year}-${String(seq.value).padStart(6, "0")}`;
};

const assertHeadsOfSchool = async (db: Db, schoolId: string, headIds: string[]) => {
  if (headIds.length === 0) return;
  const found = await db.salaryHead.count({ where: { id: { in: headIds }, schoolId } });
  if (found !== new Set(headIds).size) throw new AppError("One or more salary heads were not found", httpStatus.NOT_FOUND);
};

/* The school as printed on payslips and the salary sheet. */
const schoolForPrint = async (schoolId: string) => {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { nameEn: true, nameBn: true, logo: true, address: true, phone: true, email: true, language: true },
  });
  return school && { ...school, logo: await fileUrl(school.logo) };
};

// ------------------------------------------------------------------- heads

const getHeads = (schoolId: string) =>
  prisma.salaryHead.findMany({
    where: { schoolId },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { items: true } } },
  });

const createHead = async (schoolId: string, data: CreateHeadPayload) => {
  await assertSchoolLanguageName(schoolId, data);
  return prisma.salaryHead.create({
    data: { schoolId, nameEn: data.nameEn ?? null, nameBn: data.nameBn ?? null, kind: data.kind, sortOrder: data.sortOrder ?? 0 },
  });
};

const findHead = async (schoolId: string, headId: string) => {
  const head = await prisma.salaryHead.findFirst({ where: { id: headId, schoolId } });
  if (!head) throw new AppError("Salary head not found", httpStatus.NOT_FOUND);
  return head;
};

const updateHead = async (schoolId: string, headId: string, data: UpdateHeadPayload) => {
  const head = await findHead(schoolId, headId);
  if (data.nameEn !== undefined || data.nameBn !== undefined) {
    await assertSchoolLanguageName(schoolId, {
      nameEn: data.nameEn !== undefined ? data.nameEn : head.nameEn,
      nameBn: data.nameBn !== undefined ? data.nameBn : head.nameBn,
    });
  }
  return prisma.salaryHead.update({ where: { id: headId }, data });
};

/* Only a head no employee has; one in use is turned off instead (payslips keep their copy anyway). */
const deleteHead = async (schoolId: string, headId: string) => {
  await findHead(schoolId, headId);
  const used = await prisma.employeeSalaryItem.count({ where: { headId } });
  if (used > 0) {
    throw new AppError(`${used} employee(s) have this head in their salary. Turn it off instead`, httpStatus.CONFLICT);
  }
  await prisma.salaryHead.delete({ where: { id: headId } });
  return { id: headId };
};

// --------------------------------------------------------------- employees

const employeeInclude = {
  items: {
    select: { headId: true, amount: true, head: { select: { nameEn: true, nameBn: true, kind: true, isActive: true, sortOrder: true } } },
    orderBy: [{ head: { kind: "asc" } }, { head: { sortOrder: "asc" } }],
  },
  membership: { select: { id: true, teacherProfile: { select: { id: true } } } },
  _count: { select: { payslips: true } },
} satisfies Prisma.EmployeeInclude;

type EmployeeRow = Prisma.EmployeeGetPayload<{ include: typeof employeeInclude }>;

/* An employee for the screens: their standing pay worked out, and whether they have a login (teacher or staff). */
const employeeView = (e: EmployeeRow) => {
  const allowances = e.items.filter((i) => i.head.kind === "ALLOWANCE").reduce((s, i) => s.plus(i.amount), ZERO);
  const deductions = e.items.filter((i) => i.head.kind === "DEDUCTION").reduce((s, i) => s.plus(i.amount), ZERO);
  const { membership, _count, ...rest } = e;
  return {
    ...rest,
    // TEACHER / STAFF: has a login; null: paid only
    login: membership ? (membership.teacherProfile ? "TEACHER" : "STAFF") : null,
    hasPayslips: _count.payslips > 0,
    gross: e.basicSalary.plus(allowances).toFixed(2),
    net: e.basicSalary.plus(allowances).minus(deductions).toFixed(2),
  };
};

const getEmployees = async (schoolId: string, query: ListEmployeesQuery) => {
  const rows = await prisma.employee.findMany({
    where: { schoolId, ...(query.status ? { status: query.status } : {}) },
    orderBy: [{ status: "asc" }, { employeeNo: "asc" }],
    include: employeeInclude,
  });
  return rows.map(employeeView);
};

const findEmployee = async (db: Db, schoolId: string, employeeId: string) => {
  const employee = await db.employee.findFirst({ where: { id: employeeId, schoolId }, include: employeeInclude });
  if (!employee) throw new AppError("Employee not found", httpStatus.NOT_FOUND);
  return employee;
};

const getEmployee = async (schoolId: string, employeeId: string) => employeeView(await findEmployee(prisma, schoolId, employeeId));

const createEmployee = async (schoolId: string, data: CreateEmployeePayload) => {
  await assertSchoolLanguageName(schoolId, data);
  await assertHeadsOfSchool(prisma, schoolId, data.items.map((i) => i.headId));
  const created = await prisma.$transaction(async (tx) => {
    const employeeNo = await nextEmployeeNo(tx, schoolId);
    return tx.employee.create({
      data: {
        schoolId,
        employeeNo,
        nameEn: data.nameEn ?? null,
        nameBn: data.nameBn ?? null,
        designation: data.designation ?? null,
        phone: data.phone ?? null,
        joiningDate: data.joiningDate,
        paymentMethod: data.paymentMethod ?? "CASH",
        bankName: data.bankName ?? null,
        accountNo: data.accountNo ?? null,
        basicSalary: data.basicSalary,
        note: data.note ?? null,
        // a zero amount is no item
        items: { create: data.items.filter((i) => i.amount > 0).map((i) => ({ headId: i.headId, amount: i.amount })) },
      },
      select: { id: true },
    });
  });
  return getEmployee(schoolId, created.id);
};

const updateEmployee = async (schoolId: string, employeeId: string, data: UpdateEmployeePayload) => {
  const employee = await findEmployee(prisma, schoolId, employeeId);
  if (data.nameEn !== undefined || data.nameBn !== undefined) {
    await assertSchoolLanguageName(schoolId, {
      nameEn: data.nameEn !== undefined ? data.nameEn : employee.nameEn,
      nameBn: data.nameBn !== undefined ? data.nameBn : employee.nameBn,
    });
  }
  if (data.items) await assertHeadsOfSchool(prisma, schoolId, data.items.map((i) => i.headId));
  const joining = data.joiningDate ?? employee.joiningDate;
  const leftAt = data.leftAt !== undefined ? data.leftAt : employee.leftAt;
  if (leftAt && leftAt < joining) throw new AppError("The leaving date can't be before the joining date", httpStatus.BAD_REQUEST);

  const { items, ...fields } = data;
  await prisma.$transaction(async (tx) => {
    await tx.employee.update({
      where: { id: employeeId },
      data: {
        ...fields,
        // made inactive with no leaving date: today; active again: no leaving date
        ...(data.status === "INACTIVE" && data.leftAt === undefined && !employee.leftAt ? { leftAt: todayInBangladesh() } : {}),
        ...(data.status === "ACTIVE" && data.leftAt === undefined ? { leftAt: null } : {}),
      },
    });
    if (items) {
      await tx.employeeSalaryItem.deleteMany({ where: { employeeId } });
      const kept = items.filter((i) => i.amount > 0);
      if (kept.length > 0) await tx.employeeSalaryItem.createMany({ data: kept.map((i) => ({ employeeId, headId: i.headId, amount: i.amount })) });
    }
  }, TX);
  return getEmployee(schoolId, employeeId);
};

/* Only an employee never on a payslip (added by mistake); one with payslips is made inactive instead. */
const deleteEmployee = async (schoolId: string, employeeId: string) => {
  const employee = await findEmployee(prisma, schoolId, employeeId);
  if (employee._count.payslips > 0) {
    throw new AppError("This employee has payslips, so they stay. Mark them inactive instead", httpStatus.CONFLICT);
  }
  await prisma.employee.delete({ where: { id: employeeId } });
  return { id: employeeId };
};

/*
 * Teachers and staff with a login who aren't on payroll yet: active members with a role other
 * than the family one. For a teacher, the profile's names, designation and joining date.
 */
const getStaffCandidates = async (schoolId: string) => {
  const members = await prisma.schoolMembership.findMany({
    where: {
      schoolId,
      status: "ACTIVE",
      employee: { is: null },
      roles: { some: { role: { NOT: { name: "GUARDIAN", isSystem: true } } } },
    },
    select: {
      id: true,
      joinedAt: true,
      user: { select: { fullname: true, phone: true } },
      teacherProfile: { select: { nameEn: true, nameBn: true, designation: true, joiningDate: true, status: true } },
      roles: { select: { role: { select: { name: true, isSystem: true } } } },
    },
  });
  return members
    .filter((m) => !m.teacherProfile || m.teacherProfile.status === "ACTIVE" || m.teacherProfile.status === "ON_LEAVE")
    .map((m) => {
      const t = m.teacherProfile;
      // a staff member has only their account name: in the box of its script
      const own = m.user.fullname?.trim() ?? "";
      return {
        membershipId: m.id,
        kind: t ? ("TEACHER" as const) : ("STAFF" as const),
        nameEn: t ? t.nameEn : isBangla(own) ? null : own || null,
        nameBn: t ? t.nameBn : isBangla(own) ? own : null,
        designation: t?.designation ?? (m.roles.find((r) => !r.role.isSystem)?.role.name || null),
        phone: m.user.phone,
        joiningDate: dayKey(t?.joiningDate ?? m.joinedAt),
      };
    })
    .sort((a, b) => a.kind.localeCompare(b.kind) || displayName(a).localeCompare(displayName(b)));
};

const importStaff = async (schoolId: string, data: ImportStaffPayload) => {
  const candidates = await getStaffCandidates(schoolId);
  const chosen = data.membershipIds.map((id) => candidates.find((c) => c.membershipId === id));
  if (chosen.some((c) => !c)) throw new AppError("One or more people are already on payroll or can't be added", httpStatus.CONFLICT);
  const ids = await prisma.$transaction(async (tx) => {
    const made: string[] = [];
    for (const c of chosen) {
      const employeeNo = await nextEmployeeNo(tx, schoolId);
      const e = await tx.employee.create({
        data: {
          schoolId,
          employeeNo,
          membershipId: c!.membershipId,
          // a name in neither box can't be: the other language's is used for both
          nameEn: c!.nameEn ?? c!.nameBn,
          nameBn: c!.nameBn ?? c!.nameEn,
          designation: c!.designation,
          phone: c!.phone,
          joiningDate: new Date(`${c!.joiningDate}T00:00:00Z`),
        },
        select: { id: true },
      });
      made.push(e.id);
    }
    return made;
  }, TX);
  return { imported: ids.length };
};

// -------------------------------------------------------------------- runs

const runSelect = {
  id: true,
  kind: true,
  month: true,
  titleEn: true,
  titleBn: true,
  status: true,
  finalizedAt: true,
  note: true,
  createdAt: true,
} satisfies Prisma.PayrollRunSelect;

/* What a run's payslips add up to. */
const runTotals = (payslips: { gross: Prisma.Decimal; deductions: Prisma.Decimal; net: Prisma.Decimal; paid: Prisma.Decimal }[]) => {
  const sum = (key: "gross" | "deductions" | "net" | "paid") => payslips.reduce((s, p) => s.plus(p[key]), ZERO);
  const net = sum("net");
  const paid = sum("paid");
  return {
    employees: payslips.length,
    gross: sum("gross").toFixed(2),
    deductions: sum("deductions").toFixed(2),
    net: net.toFixed(2),
    paid: paid.toFixed(2),
    due: net.minus(paid).toFixed(2),
  };
};

const getRuns = async (schoolId: string, query: ListRunsQuery) => {
  const runs = await prisma.payrollRun.findMany({
    where: {
      schoolId,
      ...(query.kind ? { kind: query.kind } : {}),
      ...(query.year ? { month: { startsWith: `${query.year}-` } } : {}),
    },
    orderBy: [{ month: "desc" }, { createdAt: "desc" }],
    select: { ...runSelect, payslips: { select: { gross: true, deductions: true, net: true, paid: true } } },
  });
  return runs.map(({ payslips, ...run }) => ({ ...run, totals: runTotals(payslips) }));
};

const findRun = async (db: Db, schoolId: string, runId: string) => {
  const run = await db.payrollRun.findFirst({ where: { id: runId, schoolId }, select: runSelect });
  if (!run) throw new AppError("Payroll not found", httpStatus.NOT_FOUND);
  return run;
};

const assertDraft = (run: { status: string }) => {
  if (run.status !== "DRAFT") throw new AppError("This payroll is finalized. Reopen it to make changes", httpStatus.CONFLICT);
};

const payslipSelect = {
  id: true,
  employeeId: true,
  nameEn: true,
  nameBn: true,
  designation: true,
  basic: true,
  lines: true,
  gross: true,
  deductions: true,
  net: true,
  paid: true,
  absentDays: true,
  employee: { select: { employeeNo: true, paymentMethod: true, bankName: true, accountNo: true, status: true } },
} satisfies Prisma.PayslipSelect;

const payslipView = (p: Prisma.PayslipGetPayload<{ select: typeof payslipSelect }>) => ({
  ...p,
  lines: p.lines as unknown as PayslipLine[],
  due: p.net.minus(p.paid).toFixed(2),
});

/*
 * A run with its payslips (by employee number) and their totals; columns: every line name
 * on its payslips, allowances then deductions, for the salary sheet.
 */
const getRun = async (schoolId: string, runId: string) => {
  const run = await findRun(prisma, schoolId, runId);
  const payslips = await prisma.payslip.findMany({ where: { runId }, select: payslipSelect, orderBy: { employee: { employeeNo: "asc" } } });
  const views = payslips.map(payslipView);
  const columns: { key: string; nameEn: string | null; nameBn: string | null; kind: SalaryHeadKind }[] = [];
  for (const p of views) {
    for (const l of p.lines) {
      const key = `${l.kind}:${l.headId ?? `${l.nameEn ?? ""}|${l.nameBn ?? ""}`}`;
      if (!columns.some((c) => c.key === key)) columns.push({ key, nameEn: l.nameEn, nameBn: l.nameBn, kind: l.kind });
    }
  }
  columns.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "ALLOWANCE" ? -1 : 1));
  return { run, columns, payslips: views, totals: runTotals(payslips), school: await schoolForPrint(schoolId) };
};

/* The employees working in a month: joined by its end, and not left before it starts. */
const workingIn = (schoolId: string, month: string): Prisma.EmployeeWhereInput => {
  const { start, end } = monthBounds(month);
  return {
    schoolId,
    joiningDate: { lte: end },
    OR: [{ leftAt: null, status: "ACTIVE" }, { leftAt: { gte: start } }],
  };
};

/* An employee's standing pay as payslip lines: their heads still in use, allowances first. */
const linesFromItems = (items: EmployeeRow["items"]): PayslipLine[] =>
  items
    .filter((i) => i.head.isActive && i.amount.gt(0))
    .map((i) => ({ headId: i.headId, nameEn: i.head.nameEn, nameBn: i.head.nameBn, kind: i.head.kind, amount: i.amount.toFixed(2) }));

/* Absent days in the month, by employee, for those with teacher attendance (for the record only). */
const absentDaysIn = async (db: Db, schoolId: string, month: string, employees: EmployeeRow[]) => {
  const teacherOf = new Map(employees.filter((e) => e.membership?.teacherProfile).map((e) => [e.membership!.teacherProfile!.id, e.id]));
  if (teacherOf.size === 0) return new Map<string, number>();
  const { start, end } = monthBounds(month);
  const rows = await db.teacherAttendance.groupBy({
    by: ["teacherId"],
    where: { schoolId, teacherId: { in: [...teacherOf.keys()] }, status: "ABSENT", date: { gte: start, lte: end } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [teacherOf.get(r.teacherId)!, r._count._all]));
};

/* Locks the school's payroll for the call, so two "prepare" at the same moment can't both make a month. */
const lockPayroll = (tx: Tx, schoolId: string) => tx.$queryRaw`SELECT "id" FROM "School" WHERE "id" = ${schoolId} FOR UPDATE`;

const salaryPayslipsData = async (tx: Tx, schoolId: string, month: string, employees: EmployeeRow[]) => {
  const absent = await absentDaysIn(tx, schoolId, month, employees);
  return employees.map((e) => {
    const lines = linesFromItems(e.items);
    const t = totals(e.basicSalary, lines);
    return {
      employeeId: e.id,
      nameEn: e.nameEn,
      nameBn: e.nameBn,
      designation: e.designation,
      basic: e.basicSalary,
      lines: lines as unknown as Prisma.InputJsonValue,
      gross: t.gross,
      deductions: t.deductions,
      net: t.net,
      absentDays: absent.get(e.id) ?? (e.membership?.teacherProfile ? 0 : null),
    };
  });
};

/* A month's salary: a draft with a payslip for each employee working that month. One per month. */
const prepareSalary = async (schoolId: string, userId: string, data: PrepareSalaryPayload) => {
  const runId = await prisma.$transaction(async (tx) => {
    await lockPayroll(tx, schoolId);
    const existing = await tx.payrollRun.findFirst({ where: { schoolId, kind: "SALARY", month: data.month }, select: { id: true } });
    if (existing) throw new AppError(`The salary of ${data.month} is already prepared`, httpStatus.CONFLICT);
    const employees = await tx.employee.findMany({ where: workingIn(schoolId, data.month), include: employeeInclude, orderBy: { employeeNo: "asc" } });
    if (employees.length === 0) throw new AppError("No employee was working in that month. Add employees first", httpStatus.BAD_REQUEST);
    const run = await tx.payrollRun.create({
      data: { schoolId, kind: "SALARY", month: data.month, createdBy: userId, payslips: { create: await salaryPayslipsData(tx, schoolId, data.month, employees) } },
      select: { id: true },
    });
    return run.id;
  }, TX);
  return getRun(schoolId, runId);
};

/* A draft salary made again from the employees' pay as it is now (edits on its payslips are lost). */
const refreshRun = async (schoolId: string, runId: string) => {
  await prisma.$transaction(async (tx) => {
    const run = await findRun(tx, schoolId, runId);
    assertDraft(run);
    if (run.kind !== "SALARY") throw new AppError("Only a salary can be made again. Delete the bonus and prepare it anew", httpStatus.BAD_REQUEST);
    const employees = await tx.employee.findMany({ where: workingIn(schoolId, run.month), include: employeeInclude, orderBy: { employeeNo: "asc" } });
    await tx.payslip.deleteMany({ where: { runId } });
    if (employees.length > 0) {
      await tx.payslip.createMany({ data: (await salaryPayslipsData(tx, schoolId, run.month, employees)).map((p) => ({ ...p, runId })) });
    }
  }, TX);
  return getRun(schoolId, runId);
};

/*
 * A festival bonus: one line each, a share of the employee's basic pay or a set amount, for
 * the employees listed or everyone working that month (basic pay 0: the bonus is the pay).
 */
const prepareBonus = async (schoolId: string, userId: string, data: PrepareBonusPayload) => {
  await assertSchoolLanguageName(schoolId, data);
  const runId = await prisma.$transaction(async (tx) => {
    const employees = await tx.employee.findMany({
      where: data.employeeIds ? { schoolId, id: { in: data.employeeIds } } : workingIn(schoolId, data.month),
      include: employeeInclude,
      orderBy: { employeeNo: "asc" },
    });
    if (data.employeeIds && employees.length !== data.employeeIds.length) throw new AppError("One or more employees were not found", httpStatus.NOT_FOUND);
    if (employees.length === 0) throw new AppError("No employee to give the bonus to", httpStatus.BAD_REQUEST);
    const pct = data.basis === "PERCENT_OF_BASIC" ? data.value : null;
    const run = await tx.payrollRun.create({
      data: {
        schoolId,
        kind: "BONUS",
        month: data.month,
        titleEn: data.nameEn ?? null,
        titleBn: data.nameBn ?? null,
        createdBy: userId,
        payslips: {
          create: employees.map((e) => {
            const amount = pct === null ? dec(data.value) : e.basicSalary.times(pct).dividedBy(100).toDecimalPlaces(2);
            const line: PayslipLine = {
              nameEn: data.nameEn ?? null,
              nameBn: data.nameBn ?? null,
              kind: "ALLOWANCE",
              amount: amount.toFixed(2),
              note: pct === null ? null : `${pct}% × ${e.basicSalary.toFixed(2)}`,
            };
            return {
              employeeId: e.id,
              nameEn: e.nameEn,
              nameBn: e.nameBn,
              designation: e.designation,
              basic: ZERO,
              lines: [line] as unknown as Prisma.InputJsonValue,
              gross: amount,
              deductions: ZERO,
              net: amount,
            };
          }),
        },
      },
      select: { id: true },
    });
    return run.id;
  }, TX);
  return getRun(schoolId, runId);
};

const finalizeRun = async (schoolId: string, userId: string, runId: string) => {
  const run = await findRun(prisma, schoolId, runId);
  assertDraft(run);
  const count = await prisma.payslip.count({ where: { runId } });
  if (count === 0) throw new AppError("This payroll has no payslips", httpStatus.BAD_REQUEST);
  await prisma.payrollRun.update({ where: { id: runId }, data: { status: "FINAL", finalizedAt: new Date(), finalizedBy: userId } });
  return getRun(schoolId, runId);
};

/* Back to draft, while nothing has been paid on it (not even a payment since cancelled). */
const reopenRun = async (schoolId: string, runId: string) => {
  const run = await findRun(prisma, schoolId, runId);
  if (run.status === "DRAFT") return getRun(schoolId, runId);
  const payments = await prisma.salaryPayment.count({ where: { payslip: { runId } } });
  if (payments > 0) throw new AppError("Payments have been made on this payroll, so it can't go back to draft", httpStatus.CONFLICT);
  await prisma.payrollRun.update({ where: { id: runId }, data: { status: "DRAFT", finalizedAt: null, finalizedBy: null } });
  return getRun(schoolId, runId);
};

/* A draft, deleted with its payslips (a draft can't have payments). */
const deleteRun = async (schoolId: string, runId: string) => {
  const run = await findRun(prisma, schoolId, runId);
  assertDraft(run);
  await prisma.payrollRun.delete({ where: { id: runId } });
  return { id: runId };
};

const findPayslip = async (db: Db, schoolId: string, payslipId: string) => {
  const payslip = await db.payslip.findFirst({
    where: { id: payslipId, run: { schoolId } },
    select: { ...payslipSelect, runId: true, run: { select: runSelect } },
  });
  if (!payslip) throw new AppError("Payslip not found", httpStatus.NOT_FOUND);
  return payslip;
};

/* A payslip of a draft: its basic pay and lines (the whole set), the totals worked out again. */
const updatePayslip = async (schoolId: string, payslipId: string, data: UpdatePayslipPayload) => {
  const payslip = await findPayslip(prisma, schoolId, payslipId);
  assertDraft(payslip.run);
  const lines: PayslipLine[] = data.lines
    ? data.lines.map((l) => ({
        headId: l.headId ?? null,
        nameEn: l.nameEn ?? null,
        nameBn: l.nameBn ?? null,
        kind: l.kind,
        amount: dec(l.amount).toFixed(2),
        note: l.note ?? null,
      }))
    : (payslip.lines as unknown as PayslipLine[]);
  if (lines.some((l) => !l.nameEn && !l.nameBn)) throw new AppError("Every line needs a name", httpStatus.BAD_REQUEST);
  const basic = data.basic !== undefined ? dec(data.basic) : payslip.basic;
  const t = totals(basic, lines);
  await prisma.payslip.update({
    where: { id: payslipId },
    data: { basic, lines: lines as unknown as Prisma.InputJsonValue, gross: t.gross, deductions: t.deductions, net: t.net },
  });
  return getPayslip(schoolId, payslipId);
};

/* One employee taken out of a draft. */
const removePayslip = async (schoolId: string, payslipId: string) => {
  const payslip = await findPayslip(prisma, schoolId, payslipId);
  assertDraft(payslip.run);
  await prisma.payslip.delete({ where: { id: payslipId } });
  return { id: payslipId };
};

/* One payslip with its payments, for its own page and for printing. */
const getPayslip = async (schoolId: string, payslipId: string) => {
  const payslip = await findPayslip(prisma, schoolId, payslipId);
  const payments = await prisma.salaryPayment.findMany({
    where: { payslipId },
    orderBy: { createdAt: "asc" },
    select: { id: true, voucherNo: true, amount: true, paidOn: true, method: true, reference: true, fundId: true, cancelledAt: true, cancelReason: true },
  });
  const funds = await fundNames(payments.map((p) => p.fundId));
  return {
    ...payslipView(payslip),
    run: payslip.run,
    payments: payments.map((p) => ({ ...p, fund: funds.get(p.fundId) ?? null })),
    school: await schoolForPrint(schoolId),
  };
};

// ---------------------------------------------------------------- payments

const fundNames = async (ids: string[]) => {
  const funds = await prisma.fund.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, nameEn: true, nameBn: true } });
  return new Map(funds.map((f) => [f.id, f]));
};

const runLabel = (run: { kind: string; month: string; titleEn: string | null; titleBn: string | null }) =>
  run.kind === "SALARY" ? `Salary ${run.month}` : `${displayName({ nameEn: run.titleEn, nameBn: run.titleBn }) || "Bonus"} ${run.month}`;

/* The fund, locked and checked to hold `amount`, before money goes out of it. */
const fundFor = async (tx: Tx, schoolId: string, fundId: string, amount: Prisma.Decimal) => {
  const fund = await lockFund(tx, schoolId, fundId);
  if (!fund.isActive) throw new AppError("Cannot pay from an inactive fund", httpStatus.BAD_REQUEST);
  const balance = await getFundBalance(tx, schoolId, fund.id);
  if (balance.lt(amount)) throw new AppError(`Insufficient balance in the fund. Available: ${balance.toFixed(2)}`, httpStatus.BAD_REQUEST);
  return fund;
};

/* One payment: its ledger row (out of the fund), its voucher, and the payslip's paid total. */
const writePayment = async (
  tx: Tx,
  schoolId: string,
  userId: string,
  payslip: { id: string; nameEn: string | null; nameBn: string | null; run: { kind: string; month: string; titleEn: string | null; titleBn: string | null } },
  amount: Prisma.Decimal,
  data: { fundId: string; paidOn: Date; method: "CASH" | "BANK" | "MOBILE"; reference?: string | null },
) => {
  const entry = await tx.fundTransaction.create({
    data: {
      schoolId,
      fundId: data.fundId,
      type: "EXPENSE",
      source: "SALARY",
      amount,
      category: payslip.run.kind === "SALARY" ? "Salary" : "Festival bonus",
      description: `${runLabel(payslip.run)} · ${displayName(payslip)}`,
      transactionDate: data.paidOn,
      createdBy: userId,
    },
    select: { id: true },
  });
  const payment = await tx.salaryPayment.create({
    data: {
      schoolId,
      payslipId: payslip.id,
      voucherNo: await nextVoucherNo(tx, schoolId, data.paidOn),
      amount,
      paidOn: data.paidOn,
      method: data.method,
      reference: data.reference ?? null,
      fundId: data.fundId,
      ledgerEntryId: entry.id,
      createdBy: userId,
    },
  });
  await tx.payslip.update({ where: { id: payslip.id }, data: { paid: { increment: amount } } });
  return payment;
};

/* The payslips of a run locked, so two payments at the same moment can't both pay what is due. */
const lockPayslips = (tx: Tx, ids: string[]) =>
  ids.length === 0 ? Promise.resolve() : tx.$queryRaw`SELECT "id" FROM "Payslip" WHERE "id" IN (${Prisma.join(ids)}) FOR UPDATE`;

/* Money for one payslip of a finalized payroll, at most what is still due. */
const pay = async (schoolId: string, userId: string, payslipId: string, data: PayPayload) => {
  const amount = dec(data.amount);
  const payment = await prisma.$transaction(async (tx) => {
    await lockPayslips(tx, [payslipId]);
    const payslip = await findPayslip(tx, schoolId, payslipId);
    if (payslip.run.status !== "FINAL") throw new AppError("Finalize the payroll before paying it", httpStatus.CONFLICT);
    const due = payslip.net.minus(payslip.paid);
    if (due.lte(0)) throw new AppError("This payslip is already paid in full", httpStatus.CONFLICT);
    if (amount.gt(due)) throw new AppError(`At most ${due.toFixed(2)} is due on this payslip`, httpStatus.BAD_REQUEST);
    await fundFor(tx, schoolId, data.fundId, amount);
    return writePayment(tx, schoolId, userId, payslip, amount, data);
  }, TX);
  return { payment, payslip: await getPayslip(schoolId, payslipId) };
};

/* Everything still due on a finalized payroll, from one fund (all or nothing). */
const payAll = async (schoolId: string, userId: string, runId: string, data: PayAllPayload) => {
  const result = await prisma.$transaction(async (tx) => {
    const run = await findRun(tx, schoolId, runId);
    if (run.status !== "FINAL") throw new AppError("Finalize the payroll before paying it", httpStatus.CONFLICT);
    const ids = (await tx.payslip.findMany({ where: { runId }, select: { id: true } })).map((p) => p.id);
    await lockPayslips(tx, ids);
    const payslips = await tx.payslip.findMany({
      where: { runId },
      select: { id: true, nameEn: true, nameBn: true, net: true, paid: true },
      orderBy: { employee: { employeeNo: "asc" } },
    });
    const owed = payslips.map((p) => ({ ...p, run, due: p.net.minus(p.paid) })).filter((p) => p.due.gt(0));
    if (owed.length === 0) throw new AppError("Nothing is due on this payroll", httpStatus.CONFLICT);
    const total = owed.reduce((s, p) => s.plus(p.due), ZERO);
    await fundFor(tx, schoolId, data.fundId, total);
    for (const p of owed) await writePayment(tx, schoolId, userId, p, p.due, data);
    return { paid: owed.length, total: total.toFixed(2) };
  }, { ...TX, timeout: 120_000 });
  return { ...result, run: await getRun(schoolId, runId) };
};

/*
 * A payment taken back (the super admin): the opposite ledger row puts the money back in the
 * fund, the payslip owes it again, and the activity log keeps the record.
 */
const cancelPayment = async (auth: Auth, paymentId: string, data: CancelPaymentPayload) => {
  const schoolId = auth.schoolId!;
  return prisma.$transaction(async (tx) => {
    const payment = await tx.salaryPayment.findFirst({
      where: { id: paymentId, schoolId },
      include: { payslip: { select: { id: true, nameEn: true, nameBn: true, run: { select: { kind: true, month: true, titleEn: true, titleBn: true } } } } },
    });
    if (!payment) throw new AppError("Payment not found", httpStatus.NOT_FOUND);
    if (payment.cancelledAt) throw new AppError("This payment is already cancelled", httpStatus.CONFLICT);
    await lockPayslips(tx, [payment.payslipId]);
    const entry = await tx.fundTransaction.findUniqueOrThrow({ where: { id: payment.ledgerEntryId } });
    try {
      await tx.fundTransaction.create({
        data: {
          schoolId,
          fundId: entry.fundId,
          type: "INCOME",
          source: "ADJUSTMENT",
          amount: entry.amount,
          transactionDate: entry.transactionDate,
          description: `Cancelled: ${entry.description ?? ""}`.slice(0, 300),
          category: entry.category,
          reversesId: entry.id,
          createdBy: auth.userId,
        },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
        throw new AppError("This payment is already cancelled", httpStatus.CONFLICT);
      }
      throw e;
    }
    await tx.salaryPayment.update({
      where: { id: paymentId },
      data: { cancelledAt: new Date(), cancelledBy: auth.userId, cancelReason: data.reason },
    });
    await tx.payslip.update({ where: { id: payment.payslipId }, data: { paid: { decrement: payment.amount } } });
    await writeAuditLog(tx, auth, {
      action: "payroll.payment.cancel",
      entityType: "SalaryPayment",
      entityId: payment.id,
      summary: `Salary payment ${payment.voucherNo} · ${runLabel(payment.payslip.run)} · ${displayName(payment.payslip)} · ${payment.amount.toFixed(2)}`,
      reason: data.reason,
      snapshot: payment,
    });
    return { id: paymentId, cancelled: true };
  }, TX);
};

const getPayments = async (schoolId: string, query: ListPaymentsQuery) => {
  const where: Prisma.SalaryPaymentWhereInput = {
    schoolId,
    ...(query.includeCancelled ? {} : { cancelledAt: null }),
    ...(query.from || query.to ? { paidOn: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) } } : {}),
    ...(query.runId ? { payslip: { runId: query.runId } } : {}),
    ...(query.employeeId ? { payslip: { employeeId: query.employeeId } } : {}),
  };
  const [rows, total, sum] = await Promise.all([
    prisma.salaryPayment.findMany({
      where,
      orderBy: [{ paidOn: "desc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: {
        id: true,
        voucherNo: true,
        amount: true,
        paidOn: true,
        method: true,
        reference: true,
        fundId: true,
        cancelledAt: true,
        cancelReason: true,
        payslip: {
          select: {
            id: true,
            nameEn: true,
            nameBn: true,
            designation: true,
            employee: { select: { employeeNo: true } },
            run: { select: { id: true, kind: true, month: true, titleEn: true, titleBn: true } },
          },
        },
      },
    }),
    prisma.salaryPayment.count({ where }),
    prisma.salaryPayment.aggregate({ where: { ...where, cancelledAt: null }, _sum: { amount: true } }),
  ]);
  const funds = await fundNames(rows.map((r) => r.fundId));
  return {
    items: rows.map((r) => ({ ...r, fund: funds.get(r.fundId) ?? null })),
    meta: { page: query.page, limit: query.limit, total },
    // the payments that stand, among all those matching
    totalPaid: (sum._sum.amount ?? ZERO).toFixed(2),
  };
};

export const PayrollService = {
  getHeads,
  createHead,
  updateHead,
  deleteHead,
  getEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getStaffCandidates,
  importStaff,
  getRuns,
  getRun,
  prepareSalary,
  refreshRun,
  prepareBonus,
  finalizeRun,
  reopenRun,
  deleteRun,
  getPayslip,
  updatePayslip,
  removePayslip,
  pay,
  payAll,
  cancelPayment,
  getPayments,
};
