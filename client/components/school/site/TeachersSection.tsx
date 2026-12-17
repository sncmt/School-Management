import { getLocale, getTranslations } from "next-intl/server";
import { pickName } from "@/lib/i18n/names";
import type { SiteTeacher } from "@/lib/site";
import { cn } from "@/lib/utils";
import { TeacherCarousel } from "./TeacherCarousel";
import { siteScrollMargin } from "./siteStyles";

/*
 * The homepage's "Our teachers", right after About: the school's words beside the teachers it
 * picked in its settings, in its order, as photo cards that fall into place and open on hover
 * (TeacherCarousel). A teacher's card shows the name and designation; the page it opens shows the
 * specialisation (or the designation), the qualification and the years since they joined, each
 * only when the school has filled it in.
 */
export async function TeachersSection({ teachers }: { teachers: SiteTeacher[] }) {
  const [t, locale] = await Promise.all([getTranslations("schoolHome.teachers"), getLocale()]);

  return (
    <section id="teachers" aria-labelledby="teachers-title" className={cn(siteScrollMargin, "grid min-h-[calc(100svh-66px)] place-items-center bg-white")}>
      <TeacherCarousel
        label={t("label")}
        headingLines={[t("heading1"), t("heading2")]}
        description={t("description")}
        labels={{
          previous: t("previousTeacher"),
          next: t("nextTeacher"),
          close: t("close"),
          degree: t("degree"),
          experience: t("experience"),
          carousel: t("title"),
        }}
        teachers={teachers.map((teacher) => {
          const designation = teacher.designation?.trim() || null;
          const specialization = teacher.specialization?.trim() || null;
          return {
            id: teacher.id,
            name: pickName(teacher, locale),
            role: designation ?? specialization,
            tag: specialization ?? designation,
            degree: teacher.qualification?.trim() || null,
            experience: teacher.experienceYears && teacher.experienceYears >= 1 ? t("years", { count: teacher.experienceYears }) : null,
            photo: teacher.photo,
          };
        })}
      />
    </section>
  );
}
