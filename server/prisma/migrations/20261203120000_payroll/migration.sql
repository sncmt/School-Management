-- CreateEnum
CREATE TYPE "SalaryHeadKind" AS ENUM ('ALLOWANCE', 'DEDUCTION');

-- CreateEnum
CREATE TYPE "EmployeeStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "SalaryPaymentMethod" AS ENUM ('CASH', 'BANK', 'MOBILE');

-- CreateEnum
CREATE TYPE "PayrollRunKind" AS ENUM ('SALARY', 'BONUS');

-- CreateEnum
CREATE TYPE "PayrollRunStatus" AS ENUM ('DRAFT', 'FINAL');

-- AlterEnum
ALTER TYPE "FundTransactionSource" ADD VALUE 'SALARY';

-- CreateTable
CREATE TABLE "SalaryHead" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "nameEn" TEXT,
    "nameBn" TEXT,
    "kind" "SalaryHeadKind" NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryHead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "employeeNo" TEXT NOT NULL,
    "membershipId" TEXT,
    "nameEn" TEXT,
    "nameBn" TEXT,
    "designation" TEXT,
    "phone" TEXT,
    "joiningDate" DATE NOT NULL,
    "leftAt" DATE,
    "status" "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE',
    "paymentMethod" "SalaryPaymentMethod" NOT NULL DEFAULT 'CASH',
    "bankName" TEXT,
    "accountNo" TEXT,
    "basicSalary" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeSalaryItem" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "headId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "EmployeeSalaryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollRun" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "kind" "PayrollRunKind" NOT NULL,
    "month" TEXT NOT NULL,
    "titleEn" TEXT,
    "titleBn" TEXT,
    "status" "PayrollRunStatus" NOT NULL DEFAULT 'DRAFT',
    "finalizedAt" TIMESTAMP(3),
    "finalizedBy" TEXT,
    "note" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payslip" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "nameEn" TEXT,
    "nameBn" TEXT,
    "designation" TEXT,
    "basic" DECIMAL(12,2) NOT NULL,
    "lines" JSONB NOT NULL,
    "gross" DECIMAL(12,2) NOT NULL,
    "deductions" DECIMAL(12,2) NOT NULL,
    "net" DECIMAL(12,2) NOT NULL,
    "paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "absentDays" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payslip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryPayment" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "payslipId" TEXT NOT NULL,
    "voucherNo" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "paidOn" DATE NOT NULL,
    "method" "SalaryPaymentMethod" NOT NULL,
    "reference" TEXT,
    "fundId" TEXT NOT NULL,
    "ledgerEntryId" TEXT NOT NULL,
    "createdBy" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelledBy" TEXT,
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalaryPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SalaryHead_schoolId_idx" ON "SalaryHead"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_membershipId_key" ON "Employee"("membershipId");

-- CreateIndex
CREATE INDEX "Employee_schoolId_status_idx" ON "Employee"("schoolId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_schoolId_employeeNo_key" ON "Employee"("schoolId", "employeeNo");

-- CreateIndex
CREATE INDEX "EmployeeSalaryItem_headId_idx" ON "EmployeeSalaryItem"("headId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeSalaryItem_employeeId_headId_key" ON "EmployeeSalaryItem"("employeeId", "headId");

-- CreateIndex
CREATE INDEX "PayrollRun_schoolId_kind_month_idx" ON "PayrollRun"("schoolId", "kind", "month");

-- CreateIndex
CREATE INDEX "Payslip_employeeId_idx" ON "Payslip"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "Payslip_runId_employeeId_key" ON "Payslip"("runId", "employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryPayment_ledgerEntryId_key" ON "SalaryPayment"("ledgerEntryId");

-- CreateIndex
CREATE INDEX "SalaryPayment_payslipId_idx" ON "SalaryPayment"("payslipId");

-- CreateIndex
CREATE INDEX "SalaryPayment_schoolId_paidOn_idx" ON "SalaryPayment"("schoolId", "paidOn");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryPayment_schoolId_voucherNo_key" ON "SalaryPayment"("schoolId", "voucherNo");

-- AddForeignKey
ALTER TABLE "SalaryHead" ADD CONSTRAINT "SalaryHead_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "SchoolMembership"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryItem" ADD CONSTRAINT "EmployeeSalaryItem_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryItem" ADD CONSTRAINT "EmployeeSalaryItem_headId_fkey" FOREIGN KEY ("headId") REFERENCES "SalaryHead"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollRun" ADD CONSTRAINT "PayrollRun_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_runId_fkey" FOREIGN KEY ("runId") REFERENCES "PayrollRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryPayment" ADD CONSTRAINT "SalaryPayment_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryPayment" ADD CONSTRAINT "SalaryPayment_payslipId_fkey" FOREIGN KEY ("payslipId") REFERENCES "Payslip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

