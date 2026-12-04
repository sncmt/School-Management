import express from "express";
import validateRequest from "../../errorHandler/validateRequest";
import authenticate from "../../middlewares/auth";
import authorize, { superAdminOnly } from "../../middlewares/authorize";
import { PayrollController as C } from "./payroll.controller";
import { PayrollValidation as V } from "./payroll.validation";

/*
 * Payroll. view: see employees, payrolls and payments; manage: employees, heads, preparing and
 * finalizing; pay: record payments; cancel: take a payment back (the super admin only).
 */
const router = express.Router();

router.use(authenticate("SCHOOL"));

const view = authorize("payroll:view");
const manage = authorize("payroll:manage");

// ------------------------------------------------------------------- heads
router.get("/heads", view, C.getHeads);
router.post("/heads", manage, validateRequest({ body: V.createHead }), C.createHead);
router.patch("/heads/:headId", manage, validateRequest({ params: V.headIdParams, body: V.updateHead }), C.updateHead);
router.delete("/heads/:headId", manage, validateRequest({ params: V.headIdParams }), C.deleteHead);

// --------------------------------------------------------------- employees
router.get("/employees", view, validateRequest({ query: V.listEmployeesQuery }), C.getEmployees);
router.get("/employees/candidates", manage, C.getStaffCandidates);
router.post("/employees/import", manage, validateRequest({ body: V.importStaff }), C.importStaff);
router.post("/employees", manage, validateRequest({ body: V.createEmployee }), C.createEmployee);
router.get("/employees/:employeeId", view, validateRequest({ params: V.employeeIdParams }), C.getEmployee);
router.patch("/employees/:employeeId", manage, validateRequest({ params: V.employeeIdParams, body: V.updateEmployee }), C.updateEmployee);
router.delete("/employees/:employeeId", manage, validateRequest({ params: V.employeeIdParams }), C.deleteEmployee);

// -------------------------------------------------------------------- runs
router.get("/runs", view, validateRequest({ query: V.listRunsQuery }), C.getRuns);
router.post("/runs/salary", manage, validateRequest({ body: V.prepareSalary }), C.prepareSalary);
router.post("/runs/bonus", manage, validateRequest({ body: V.prepareBonus }), C.prepareBonus);
router.get("/runs/:runId", view, validateRequest({ params: V.runIdParams }), C.getRun);
router.post("/runs/:runId/refresh", manage, validateRequest({ params: V.runIdParams }), C.refreshRun);
router.post("/runs/:runId/finalize", manage, validateRequest({ params: V.runIdParams }), C.finalizeRun);
router.post("/runs/:runId/reopen", manage, validateRequest({ params: V.runIdParams }), C.reopenRun);
router.delete("/runs/:runId", manage, validateRequest({ params: V.runIdParams }), C.deleteRun);
router.post("/runs/:runId/pay-all", authorize("payroll:pay"), validateRequest({ params: V.runIdParams, body: V.payAll }), C.payAll);

// ---------------------------------------------------------------- payslips
router.get("/payslips/:payslipId", view, validateRequest({ params: V.payslipIdParams }), C.getPayslip);
router.patch("/payslips/:payslipId", manage, validateRequest({ params: V.payslipIdParams, body: V.updatePayslip }), C.updatePayslip);
router.delete("/payslips/:payslipId", manage, validateRequest({ params: V.payslipIdParams }), C.removePayslip);
router.post("/payslips/:payslipId/pay", authorize("payroll:pay"), validateRequest({ params: V.payslipIdParams, body: V.pay }), C.pay);

// ---------------------------------------------------------------- payments
router.get("/payments", view, validateRequest({ query: V.listPaymentsQuery }), C.getPayments);
router.post(
  "/payments/:paymentId/cancel",
  // a money reversal: the school super admin only
  authorize("payroll:cancel"),
  superAdminOnly,
  validateRequest({ params: V.paymentIdParams, body: V.cancelPayment }),
  C.cancelPayment,
);

export const payrollRoutes = router;
