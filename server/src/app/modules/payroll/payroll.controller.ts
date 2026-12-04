import type { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../shared/catchAsync";
import sendResponse from "../../shared/sendResponse";
import { PayrollService } from "./payroll.service";
import type { ListEmployeesQuery, ListPaymentsQuery, ListRunsQuery } from "./payroll.validation";

const school = (req: Request) => req.auth!.schoolId!;
const user = (req: Request) => req.auth!.userId;
const param = (req: Request, name: string) => req.params[name] as string;

/* A handler that replies with what `run` returns. */
const handle = (message: string, run: (req: Request) => Promise<unknown>, statusCode: number = httpStatus.OK) =>
  catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode, success: true, message, data: await run(req) });
  });

export const PayrollController = {
  // heads
  getHeads: handle("Salary heads retrieved", (req) => PayrollService.getHeads(school(req))),
  createHead: handle("Salary head added", (req) => PayrollService.createHead(school(req), req.body), httpStatus.CREATED),
  updateHead: handle("Salary head updated", (req) => PayrollService.updateHead(school(req), param(req, "headId"), req.body)),
  deleteHead: handle("Salary head deleted", (req) => PayrollService.deleteHead(school(req), param(req, "headId"))),

  // employees
  getEmployees: handle("Employees retrieved", (req) => PayrollService.getEmployees(school(req), req.query as unknown as ListEmployeesQuery)),
  getEmployee: handle("Employee retrieved", (req) => PayrollService.getEmployee(school(req), param(req, "employeeId"))),
  createEmployee: handle("Employee added", (req) => PayrollService.createEmployee(school(req), req.body), httpStatus.CREATED),
  updateEmployee: handle("Employee updated", (req) => PayrollService.updateEmployee(school(req), param(req, "employeeId"), req.body)),
  deleteEmployee: handle("Employee deleted", (req) => PayrollService.deleteEmployee(school(req), param(req, "employeeId"))),
  getStaffCandidates: handle("Staff retrieved", (req) => PayrollService.getStaffCandidates(school(req))),
  importStaff: handle("Staff added to payroll", (req) => PayrollService.importStaff(school(req), req.body), httpStatus.CREATED),

  // runs
  getRuns: handle("Payrolls retrieved", (req) => PayrollService.getRuns(school(req), req.query as unknown as ListRunsQuery)),
  getRun: handle("Payroll retrieved", (req) => PayrollService.getRun(school(req), param(req, "runId"))),
  prepareSalary: handle("Salary prepared", (req) => PayrollService.prepareSalary(school(req), user(req), req.body), httpStatus.CREATED),
  prepareBonus: handle("Bonus prepared", (req) => PayrollService.prepareBonus(school(req), user(req), req.body), httpStatus.CREATED),
  refreshRun: handle("Salary made again", (req) => PayrollService.refreshRun(school(req), param(req, "runId"))),
  finalizeRun: handle("Payroll finalized", (req) => PayrollService.finalizeRun(school(req), user(req), param(req, "runId"))),
  reopenRun: handle("Payroll reopened", (req) => PayrollService.reopenRun(school(req), param(req, "runId"))),
  deleteRun: handle("Payroll deleted", (req) => PayrollService.deleteRun(school(req), param(req, "runId"))),

  // payslips
  getPayslip: handle("Payslip retrieved", (req) => PayrollService.getPayslip(school(req), param(req, "payslipId"))),
  updatePayslip: handle("Payslip updated", (req) => PayrollService.updatePayslip(school(req), param(req, "payslipId"), req.body)),
  removePayslip: handle("Payslip removed", (req) => PayrollService.removePayslip(school(req), param(req, "payslipId"))),

  // payments
  pay: handle("Payment recorded", (req) => PayrollService.pay(school(req), user(req), param(req, "payslipId"), req.body), httpStatus.CREATED),
  payAll: handle("Payroll paid", (req) => PayrollService.payAll(school(req), user(req), param(req, "runId"), req.body), httpStatus.CREATED),
  cancelPayment: handle("Payment cancelled", (req) => PayrollService.cancelPayment(req.auth!, param(req, "paymentId"), req.body)),
  getPayments: handle("Payments retrieved", (req) => PayrollService.getPayments(school(req), req.query as unknown as ListPaymentsQuery)),
};
