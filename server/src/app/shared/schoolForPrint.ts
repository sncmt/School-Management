import { prisma } from "../../../lib/prisma";
import { fileUrl } from "./storage";

/** The school as printed at the head of a sheet (payslips, salary sheet, exam routine). */
export const schoolForPrint = async (schoolId: string) => {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { nameEn: true, nameBn: true, logo: true, address: true, phone: true, email: true, language: true },
  });
  return school && { ...school, logo: await fileUrl(school.logo) };
};
