import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { RequirePermission } from "@/components/auth/Can";
import { PayrollPage } from "@/components/school/payroll/PayrollPage";
import { PAYROLL_PERMISSIONS } from "@/lib/school/moneyPermissions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("school.payroll");
  return { title: t("title") };
}

export default function SchoolPayrollPage() {
  return (
    <RequirePermission permission={PAYROLL_PERMISSIONS} any>
      {/* the open tab is in the address (?tab=employees) */}
      <Suspense>
        <PayrollPage />
      </Suspense>
    </RequirePermission>
  );
}
