"use client";

import { Banknote, Gift, ListTree, Receipt, Users, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PageHero } from "@/components/layout/PageHero";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCan } from "@/lib/auth/hooks";
import { BonusTab } from "./BonusTab";
import { EmployeesTab } from "./EmployeesTab";
import { HeadsTab } from "./HeadsTab";
import { PaymentsTab } from "./PaymentsTab";
import { SalaryTab } from "./SalaryTab";

const ICONS: Record<string, LucideIcon> = { salary: Banknote, bonus: Gift, employees: Users, payments: Receipt, heads: ListTree };

/*
 * Payroll: the month's salary, festival bonuses, the employees and their pay, the payments
 * made, and the school's pay heads. The open tab is in the address (/payroll?tab=employees).
 */
export function PayrollPage() {
  const t = useTranslations("school.payroll");
  const can = useCan();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const canView = can("payroll:view");
  const canManage = can("payroll:manage");
  const canPay = can("payroll:pay");
  const tabs = [canView && "salary", canView && "bonus", canView && "employees", canView && "payments", canView && "heads"].filter(Boolean) as string[];
  const asked = params.get("tab");
  const tab = asked && tabs.includes(asked) ? asked : tabs[0];
  const setTab = (next: string) => {
    const query = new URLSearchParams(params);
    if (next === tabs[0]) query.delete("tab");
    else query.set("tab", next);
    const qs = query.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <div className="space-y-2">
      <PageHero title={t("title")} description={t("description")} className="no-print" />
      <Tabs value={tab} onValueChange={setTab} className="gap-2">
        <TabsList variant="strip" className="no-print">
          {tabs.map((name) => {
            const Icon = ICONS[name];
            return (
              <TabsTrigger key={name} value={name}>
                <Icon />
                {t(`tabs.${name}` as "tabs.salary")}
              </TabsTrigger>
            );
          })}
        </TabsList>
        <TabsContent value="salary">
          <SalaryTab canManage={canManage} canPay={canPay} />
        </TabsContent>
        <TabsContent value="bonus">
          <BonusTab canManage={canManage} canPay={canPay} />
        </TabsContent>
        <TabsContent value="employees">
          <EmployeesTab canManage={canManage} />
        </TabsContent>
        <TabsContent value="payments">
          <PaymentsTab />
        </TabsContent>
        <TabsContent value="heads">
          <HeadsTab canManage={canManage} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
