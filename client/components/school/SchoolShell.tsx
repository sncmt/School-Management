"use client";

import { AppWindow, School } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SidebarShell } from "@/components/layout/SidebarShell";
import { topBarButton } from "@/components/layout/topBar";
import { useSchoolMe } from "@/lib/auth/hooks";
import { publicSchoolRoutes } from "@/lib/auth/routes";
import { useTranslations } from "next-intl";
import { useLocalizedName } from "@/lib/i18n/names";
import { useNewApplicationCount } from "@/lib/school/admissions";
import { cn } from "@/lib/utils";
import { AnnouncementsMenu } from "./announcements/AnnouncementsMenu";
import { MessagesMenu } from "./messages/MessagesMenu";
import { schoolMenu } from "./navigation";
import { SchoolBottomNav, useBottomNavHasMessages } from "./SchoolBottomNav";

/** School layout: the school's name and logo, its modules in the sidebar. */
export function SchoolShell({ children }: { children: ReactNode }) {
  const t = useTranslations("nav");
  const tShell = useTranslations("shell");
  const me = useSchoolMe();
  const name = useLocalizedName();
  const bottomHasMessages = useBottomNavHasMessages();
  const newApplications = useNewApplicationCount(!!me?.isSuperAdmin);

  const icon = me?.school.logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- school logos can be on any host
    <img src={me.school.logo} alt="" className="size-9 object-contain" />
  ) : (
    <School className="size-5" />
  );

  return (
    <SidebarShell
      session="SCHOOL"
      brand={{
        icon,
        // the school's full name, in the top bar
        title: me ? name(me.school) : "",
        // beside the logo in the menu
        sidebarTitle: t("dashboard"),
        // everyone sees the year they are working in
        // (school and college: both current years, "2026 · 2026-27")
        subtitle: me?.academicYears?.length
          ? tShell("session", { year: me.academicYears.map((y) => y.name).join(" · ") })
          : me?.academicYear?.name && tShell("session", { year: me.academicYear.name }),
        home: "/dashboard",
      }}
      menu={schoolMenu}
      badges={{ "/admissions": newApplications }}
      // everyone: the way to the school's public homepage. Then the super admin: the platform's
      // announcements (the bell). Families and teachers: their messages (on a phone those are in the
      // bottom bar instead). Other staff get no messages.
      topBarItems={
        <>
          <Link
            href={publicSchoolRoutes.home}
            className={cn(topBarButton, "w-9 sm:w-10 lg:w-auto lg:px-3")}
            aria-label={tShell("website")}
            title={tShell("website")}
          >
            <AppWindow className="size-4" />
            <span className="hidden font-medium lg:inline">{tShell("website")}</span>
          </Link>
          {me?.isSuperAdmin ? (
            <AnnouncementsMenu />
          ) : bottomHasMessages ? (
            <div className="hidden md:block">
              <MessagesMenu />
            </div>
          ) : null}
        </>
      }
      // a phone's bottom bar of the main pages
      bottomNav={<SchoolBottomNav />}
    >
      {children}
    </SidebarShell>
  );
}
