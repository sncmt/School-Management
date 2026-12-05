import { prisma } from "../../../lib/prisma";
import { fileUrl } from "./storage";

/*
 * Whose signature is printed on a signature line. The line's label says who signs (result and
 * admit cards, ID cards have the school's own labels):
 *  - "Class teacher": the class teacher of the student's section in that year;
 *  - "Head teacher" / "Principal": the working teacher whose designation is that title.
 * Labels and designations are read in English or Bangla. Any other label ("Guardian"), or a
 * person with no signature uploaded, leaves the line blank for signing by hand.
 */

export type HeadSigner = "HEAD_TEACHER" | "PRINCIPAL";
type Signer = HeadSigner | "CLASS_TEACHER";

const TITLES: Record<Signer, string[]> = {
  HEAD_TEACHER: ["head teacher", "headteacher", "head master", "headmaster", "head mistress", "headmistress", "প্রধান শিক্ষক", "প্রধান শিক্ষিকা", "প্রধানশিক্ষক"],
  PRINCIPAL: ["principal", "অধ্যক্ষ"],
  CLASS_TEACHER: ["class teacher", "শ্রেণি শিক্ষক", "শ্রেণী শিক্ষক", "শ্রেণিশিক্ষক", "ক্লাস টিচার"],
};

/*
 * Who a label or a designation names, and whether as "acting". The whole text must be the
 * title: "Assistant Head Teacher", "Vice Principal" and "উপাধ্যক্ষ" are other people.
 */
export const titleOf = (text: string | null | undefined): { signer: Signer; acting: boolean } | null => {
  let title = (text ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[().,:_\-–—]+/g, " ")
    // "Head Teacher's signature", "প্রধান শিক্ষকের স্বাক্ষর"
    .replace(/(signature|(এর )?স্বাক্ষর)\s*$/, "")
    .replace(/শিক্ষকের\s*$/, "শিক্ষক")
    .replace(/অধ্যক্ষের\s*$/, "অধ্যক্ষ");
  const acting = /\bacting\b|\bin charge\b|ভারপ্রাপ্ত/.test(title);
  title = title
    .replace(/\bacting\b|\bin charge\b|ভারপ্রাপ্ত/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const signer = (Object.keys(TITLES) as Signer[]).find((s) => TITLES[s].some((t) => t.normalize("NFC") === title));
  return signer ? { signer, acting } : null;
};

/**
 * Who is the head teacher and who the principal: their names and signature picture
 * (signed link, null when none), or null when no working teacher holds the title.
 */
export const headSigners = async (schoolId: string) => {
  const teachers = await prisma.teacherProfile.findMany({
    where: { schoolId, status: { in: ["ACTIVE", "ON_LEAVE"] }, designation: { not: null } },
    orderBy: { createdAt: "asc" },
    select: { nameEn: true, nameBn: true, designation: true, status: true, signature: true },
  });
  const titled = teachers.map((t) => ({ ...t, title: titleOf(t.designation) }));
  // at work before on leave, the post holder before an acting one, then one who has a signature
  const rank = (t: (typeof titled)[number]) => (t.status === "ACTIVE" ? 0 : 4) + (t.title!.acting ? 2 : 0) + (t.signature ? 0 : 1);
  const of = async (signer: HeadSigner) => {
    const t = titled.filter((t) => t.title?.signer === signer).sort((a, b) => rank(a) - rank(b))[0];
    return t ? { nameEn: t.nameEn, nameBn: t.nameBn, signature: await fileUrl(t.signature) } : null;
  };
  const [head, principal] = await Promise.all([of("HEAD_TEACHER"), of("PRINCIPAL")]);
  return { HEAD_TEACHER: head, PRINCIPAL: principal };
};

/** The head teacher's and the principal's signature pictures (signed links), null when there is none. */
export const headSignatures = async (schoolId: string): Promise<Record<HeadSigner, string | null>> => {
  const { HEAD_TEACHER, PRINCIPAL } = await headSigners(schoolId);
  return { HEAD_TEACHER: HEAD_TEACHER?.signature ?? null, PRINCIPAL: PRINCIPAL?.signature ?? null };
};

/* Each section's class teacher's signature in the year. */
const classTeacherSignatures = async (academicYearId: string, sectionIds: string[]) => {
  const configs = await prisma.sectionYearConfig.findMany({
    where: { academicYearId, sectionId: { in: sectionIds }, classTeacherMembershipId: { not: null } },
    select: { sectionId: true, classTeacherMembership: { select: { teacherProfile: { select: { signature: true } } } } },
  });
  return new Map(
    await Promise.all(configs.map(async (c) => [c.sectionId, await fileUrl(c.classTeacherMembership?.teacherProfile?.signature)] as const)),
  );
};

/**
 * For signature lines printed on students' documents: a function giving, for a student's
 * section, one picture (or null) per label, in the labels' order.
 */
export const signaturesForLines = async (schoolId: string, labels: readonly string[], academicYearId: string, sectionIds: string[]) => {
  const signers = labels.map((label) => titleOf(label)?.signer ?? null);
  const [heads, classTeachers] = await Promise.all([
    signers.some((s) => s === "HEAD_TEACHER" || s === "PRINCIPAL") ? headSignatures(schoolId) : null,
    signers.includes("CLASS_TEACHER") ? classTeacherSignatures(academicYearId, [...new Set(sectionIds)]) : null,
  ]);
  return (sectionId: string) =>
    signers.map((s) => {
      if (s === "CLASS_TEACHER") return classTeachers?.get(sectionId) ?? null;
      return s ? (heads?.[s] ?? null) : null;
    });
};
