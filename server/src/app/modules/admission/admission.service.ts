import httpStatus from "http-status";
import type { Prisma } from "../../../../generated/prisma/client";
import { prisma } from "../../../../lib/prisma";
import { AppError } from "../../errorHandler/AppError";
import { DomainUtils } from "../../utils/domain";
import type { ApplicationListQuery, ApplyPayload, UpdateStatusPayload } from "./admission.validation";

/* The school whose site the form was sent from, while its admission is open. */
const openSchool = async (hostname: string) => {
  const subdomain = DomainUtils.getSchoolSubdomain(hostname);
  const school = subdomain
    ? await prisma.school.findUnique({
        where: { subdomain },
        select: { id: true, status: true, admissionInfo: { select: { openYear: true } } },
      })
    : null;
  if (!school || school.status !== "ACTIVE") throw new AppError("School not found!", httpStatus.NOT_FOUND);

  const year = school.admissionInfo?.openYear.trim();
  if (!year) throw new AppError("Admission is not open at the moment", httpStatus.CONFLICT);
  return { schoolId: school.id, year };
};

/* The class applied for: one of the school's, or the typed name when it has none set up. */
const chosenClass = async (schoolId: string, { classId, className }: ApplyPayload) => {
  if (classId) {
    const found = await prisma.schoolClass.findFirst({ where: { id: classId, schoolId }, select: { id: true, name: true } });
    if (!found) throw new AppError("That class is no longer offered; reload the page and choose again", httpStatus.BAD_REQUEST);
    return { classId: found.id, className: found.name };
  }
  const classes = await prisma.schoolClass.count({ where: { schoolId } });
  if (classes > 0 || !className) throw new AppError("Choose the class you are applying for", httpStatus.BAD_REQUEST);
  return { classId: null, className };
};

const apply = async (hostname: string, payload: ApplyPayload) => {
  const { schoolId, year } = await openSchool(hostname);
  const { classId: _classId, className: _className, website: _website, dateOfBirth, ...fields } = payload;
  const born = new Date(dateOfBirth);

  // the same child sent twice (a second press, a second visit)
  const sent = await prisma.admissionApplication.findFirst({
    where: { schoolId, year, dateOfBirth: born, guardianPhone: fields.guardianPhone, nameEn: { equals: fields.nameEn, mode: "insensitive" } },
    select: { id: true },
  });
  if (sent) throw new AppError("The school already has an application for this student", httpStatus.CONFLICT);

  await prisma.admissionApplication.create({
    data: { ...fields, ...(await chosenClass(schoolId, payload)), dateOfBirth: born, schoolId, year },
  });
};

/* The school's applications, newest first, with how many are in each status (of the chosen year). */
const list = async (schoolId: string, query: ApplicationListQuery) => {
  const { status, classId, year, search, page, limit, sortOrder } = query;
  const inYear: Prisma.AdmissionApplicationWhereInput = { schoolId, ...(year ? { year } : {}) };
  const where: Prisma.AdmissionApplicationWhereInput = {
    ...inYear,
    ...(status ? { status } : {}),
    ...(classId ? { classId } : {}),
    ...(search
      ? {
          OR: (["nameEn", "nameBn", "fatherName", "motherName", "guardianPhone"] as const).map((field) => ({
            [field]: { contains: search, mode: "insensitive" as const },
          })),
        }
      : {}),
  };

  const [items, total, byStatus, years] = await Promise.all([
    prisma.admissionApplication.findMany({
      where,
      orderBy: [{ createdAt: sortOrder }, { id: sortOrder }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.admissionApplication.count({ where }),
    prisma.admissionApplication.groupBy({ by: ["status"], where: inYear, _count: { _all: true } }),
    prisma.admissionApplication.findMany({ where: { schoolId }, distinct: ["year"], select: { year: true }, orderBy: { year: "desc" } }),
  ]);

  const counts = { NEW: 0, CONTACTED: 0, ADMITTED: 0, REJECTED: 0 };
  for (const row of byStatus) counts[row.status] = row._count._all;

  return {
    data: { items, counts, years: years.map((y) => y.year) },
    meta: { page, limit, total },
  };
};

const updateStatus = async (schoolId: string, id: string, { status }: UpdateStatusPayload) => {
  const found = await prisma.admissionApplication.findFirst({ where: { id, schoolId }, select: { id: true } });
  if (!found) throw new AppError("Application not found", httpStatus.NOT_FOUND);
  return prisma.admissionApplication.update({ where: { id }, data: { status } });
};

export const AdmissionService = { apply, list, updateStatus };
