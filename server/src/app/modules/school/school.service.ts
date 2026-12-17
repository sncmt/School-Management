import { prisma } from "../../../../lib/prisma";
import { AppError } from "../../errorHandler/AppError";
import httpStatus from "http-status";
import { generateSchoolCode } from "../../helpers/schoolCode";
import type {
  ChangeableSchoolStatus,
  CreateSchoolPayload,
  GetAllSchoolsQuery,
  UpdateSchoolPayload,
} from "./school.type";
import type { InstitutionType, SchoolStatus } from "../../../../generated/prisma/enums";
import { tracksOf } from "../../shared/academicYears";
import { buildQueryOptions, paginate } from "../../utils/queryBuilder";
import { Prisma } from "../../../../generated/prisma/client";
import { PasswordUtils } from "../../utils/password";
import { processImage } from "../../shared/imageUpload";
import { deleteFile, fileKey, putFile, withFileUrls } from "../../shared/storage";
import { activeStudents as countActiveStudents, assertChoosablePackage, priceOf } from "../package/package.service";
import { logPasswordChange } from "../auth/passwordLog";


const createSchool = async (data: CreateSchoolPayload) => {

   const [subdomainTaken, emailTaken, emailUsedByUser] = await Promise.all([
    prisma.school.findUnique({
      where: { subdomain: data.subdomain },
      select: { id: true },
    }),
    prisma.school.findUnique({
      where: { email: data.email },
      select: { id: true },
    }),
    prisma.user.findUnique({
      where: { email: data.email },
      select: { id: true },
    }),
  ]);

  if (subdomainTaken)
    throw new AppError("Subdomain is already taken", httpStatus.CONFLICT);
  if (emailTaken)
    throw new AppError(
      "Email is already in use by another school",
      httpStatus.CONFLICT,
    );
  if (emailUsedByUser)
    throw new AppError(
      "This email already belongs to a user account. Every school needs its own email address",
      httpStatus.CONFLICT,
    );

  // only a package that is switched on
  await assertChoosablePackage(prisma, data.packageId);

  let schoolCode = generateSchoolCode();
  while (await prisma.school.findUnique({ where: { schoolCode } })) {
    schoolCode = generateSchoolCode();
  }

  return prisma.school.create({
    data: { ...data, schoolCode, status: "PENDING" },
  });
};

/*
 * Activates a school: its super admin account and free modules. Its plan was chosen when it was
 * created; its subscription payments are recorded by hand afterwards (Subscriptions).
 */
const activateSchool = async (schoolId: string) => {
  const school = await prisma.school.findUnique({ where: { id: schoolId } });

  if (!school) {
    throw new AppError("School not found", httpStatus.NOT_FOUND);
  }
  if (school.status === "ACTIVE") {
    throw new AppError("School is already active", httpStatus.BAD_REQUEST);
  }
  if (!school.email) {
    throw new AppError(
      "School must have an email set before it can be activated",
      httpStatus.BAD_REQUEST,
    );
  }

  // Fail fast, before touching the DB, if this email is already taken
  // by an unrelated User account.
  const existingUser = await prisma.user.findUnique({
    where: { email: school.email },
    select: { id: true },
  });
  if (existingUser) {
    throw new AppError(
      "A user with this email already exists. Cannot auto-create a super admin account.",
      httpStatus.CONFLICT,
    );
  }

  const temporaryPassword = PasswordUtils.generateTemporaryPassword();
  const passwordHash = await PasswordUtils.hashPassword(temporaryPassword);

  const result = await prisma.$transaction(async (tx) => {
    const updatedSchool = await tx.school.update({
      where: { id: schoolId },
      data: { status: "ACTIVE", activationDate: new Date() },
    });

    // 1. Provision free modules
    const freeModules = await tx.module.findMany({
      where: { type: "FREE", isActive: true },
      select: { id: true },
    });
    
    if (freeModules.length > 0) {
      await tx.schoolModule.createMany({
        data: freeModules.map((m) => ({ schoolId, moduleId: m.id, isEnabled: true })),
        skipDuplicates: true,
      });
    }

    // 2. Ensure SCHOOL_SUPER_ADMIN role exists for this school
    const superAdminRole = await tx.role.upsert({
      where: { scope_schoolId_name: { scope: "SCHOOL", schoolId, name: "SCHOOL_SUPER_ADMIN" } },
      update: {},
      create: {
        scope: "SCHOOL",
        schoolId,
        name: "SCHOOL_SUPER_ADMIN",
        description: "Full access within this school",
        isSystem: true,
      },
    });

    // 3. Create the super admin user, using the school's own email/name
    const superAdminUser = await tx.user.create({
      data: {
        fullname: updatedSchool.nameEn,
        email: updatedSchool.email!, // already validated non-null above
        password: passwordHash,
      },
    });

    // 4. Membership + role assignment
    const membership = await tx.schoolMembership.create({
      data: { userId: superAdminUser.id, schoolId, status: "ACTIVE" },
    });

    await tx.userRole.create({
      data: { userId: superAdminUser.id, roleId: superAdminRole.id, membershipId: membership.id },
    });

    return { school: updatedSchool, superAdminUser };
  });

  return {
    school: result.school,
    superAdmin: {
      id: result.superAdminUser.id,
      fullname: result.superAdminUser.fullname,
      email: result.superAdminUser.email,
    },
    temporaryPassword,
  };
};

// const createSchoolSuperAdmin = async (
//   schoolId: string,
//   data: { fullname: string; email: string },
// ) => {
//   const school = await prisma.school.findUnique({ where: { id: schoolId } });
//   if (!school) throw new AppError("School not found", httpStatus.NOT_FOUND);
//   if (school.status !== "ACTIVE") {
//     throw new AppError(
//       "School must be active before adding a super admin",
//       httpStatus.BAD_REQUEST,
//     );
//   }

//   const superAdminRole = await prisma.role.findUnique({
//     where: {
//       scope_schoolId_name: {
//         scope: "SCHOOL",
//         schoolId,
//         name: "SCHOOL_SUPER_ADMIN",
//       },
//     },
//   });
//   if (!superAdminRole) {
//     throw new AppError(
//       "Super admin role not provisioned for this school",
//       httpStatus.INTERNAL_SERVER_ERROR,
//     );
//   }

//   let user = await prisma.user.findUnique({ where: { email: data.email } });
//   let temporaryPassword: string | undefined;

//   if (!user) {
//   const temporaryPassword = PasswordUtils.generateTemporaryPassword();
//   const passwordHash = await PasswordUtils.hashPassword(temporaryPassword);
  
//     user = await prisma.user.create({
//       data: {
//         fullname: data.fullname,
//         email: data.email,
//         password: passwordHash,
//       },
//     });
//   }

//   const membership = await prisma.schoolMembership.upsert({
//     where: { userId_schoolId: { userId: user.id, schoolId } },
//     update: { status: "ACTIVE" },
//     create: { userId: user.id, schoolId, status: "ACTIVE" },
//   });

//   await prisma.userRole.upsert({
//     where: {
//       userId_roleId_membershipId: {
//         userId: user.id,
//         roleId: superAdminRole.id,
//         membershipId: membership.id,
//       },
//     },
//     update: {},
//     create: {
//       userId: user.id,
//       roleId: superAdminRole.id,
//       membershipId: membership.id,
//     },
//   });

//   return {
//     user: { id: user.id, fullname: user.fullname, email: user.email },
//     temporaryPassword, // undefined if the user already existed (e.g. staff at another school too)
//   };
// };

const getAllSchools = async (query: GetAllSchoolsQuery) => {
  const { where, orderBy, skip, take, page, limit } = buildQueryOptions(query, {
    searchableFields: ["nameEn", "nameBn", "subdomain", "schoolCode", "phone", "email"],
  });

  const result = await paginate(
    (args) => prisma.school.findMany(args),
    (args) => prisma.school.count(args),
    // the package's name and limit, for the list
    { where, orderBy, skip, take, include: { package: { select: { id: true, code: true, name: true, maxStudents: true } } } } as Prisma.SchoolFindManyArgs,
    page,
    limit,
  );

  // the stored logo keys as signed links
  return {
    ...result,
    data: await Promise.all(result.data.map((school) => withFileUrls(school, ["logo", "favicon"]))),
  };
};

/*
 * What a school's own site may show before anyone logs in: name, logo, language, colours,
 * contacts, the homepage's slider and admission section, and its counts of active students and
 * working teachers. Only active schools; anything else
 * is "not found".
 */
const getPublicSite = async (subdomain: string) => {
  const school = await prisma.school.findUnique({
    where: { subdomain },
    select: {
      nameEn: true,
      nameBn: true,
      subdomain: true,
      language: true,
      logo: true,
      favicon: true,
      // its accent colour, for every page of its site (null = the default)
      accentColor: true,
      sidebarColor: true,
      // the contacts of its public homepage: the public email, or else the super admin's (login) email
      publicEmail: true,
      email: true,
      phone: true,
      address: true,
      website: true,
      status: true,
      slides: { select: { id: true, image: true, caption: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      admissionInfo: { select: { requirements: true, dates: true, fees: true, openYear: true } },
      // what the admission form offers to apply for
      classes: { select: { id: true, name: true }, orderBy: [{ track: "asc" }, { numericLevel: "asc" }, { name: "asc" }] },
      about: {
        select: {
          body: true,
          image: true,
          facts: true,
          heroLine: true,
          heroVideoUrl: true,
          tagline: true,
          footerNote: true,
          principalMessage: true,
          principalName: true,
          principalTitle: true,
          principalPhoto: true,
          facebookUrl: true,
          youtubeUrl: true,
          instagramUrl: true,
          facilities: true,
        },
      },
      galleryPhotos: { select: { id: true, image: true, caption: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      // the teachers the school picked for its homepage, in its order (only those still working)
      teacherProfiles: {
        where: { siteOrder: { not: null }, status: { in: ["ACTIVE", "ON_LEAVE"] } },
        orderBy: { siteOrder: "asc" },
                select: { id: true, nameEn: true, nameBn: true, designation: true, specialization: true, qualification: true, joiningDate: true, photo: true },
      },
      // the homepage's figures: its active students and its working teachers
      _count: {
        select: {
          students: { where: { status: "ACTIVE" } },
          teacherProfiles: { where: { status: { in: ["ACTIVE", "ON_LEAVE"] } } },
        },
      },
    },
  });
  if (!school || school.status !== "ACTIVE") {
    throw new AppError("School not found!", httpStatus.NOT_FOUND);
  }

  const { status: _status, email, slides, admissionInfo, about, galleryPhotos, teacherProfiles, _count, ...site } = school;
  const [withUrls, signedSlides, signedAbout, signedGallery, signedTeachers] = await Promise.all([
    withFileUrls({ ...site, publicEmail: site.publicEmail ?? email }, ["logo", "favicon"]),
    Promise.all(slides.map((slide) => withFileUrls(slide, ["image"]))),
    about ? withFileUrls(about, ["image", "principalPhoto", "heroVideoUrl"]) : null,
    Promise.all(galleryPhotos.map((photo) => withFileUrls(photo, ["image"]))),
    Promise.all(teacherProfiles.map((teacher) => withFileUrls(teacher, ["photo"]))),
  ]);
  // a picture that can't be linked (storage off) is left out
  return {
    ...withUrls,
    slides: signedSlides.filter((slide) => slide.image),
    // never saved = nothing to show
    admission: admissionInfo ?? { requirements: [], dates: [], fees: [], openYear: "" },
    // tagline / footerNote "" = the site shows its default lines
    about: signedAbout ?? {
      body: "",
      image: null,
      facts: [],
      heroLine: "",
      heroVideoUrl: "",
      tagline: "",
      footerNote: "",
      principalMessage: "",
      principalName: "",
      principalTitle: "",
      principalPhoto: null,
      facebookUrl: "",
      youtubeUrl: "",
      instagramUrl: "",
      facilities: [],
    },
    gallery: signedGallery.filter((photo) => photo.image),
    // a teacher without a photo still shows (with a drawn silhouette)
        // the joining date becomes whole years of experience (the date itself isn't public)
    teachers: signedTeachers.map(({ joiningDate, ...teacher }) => ({
      ...teacher,
      experienceYears: joiningDate ? Math.max(0, Math.floor((Date.now() - joiningDate.getTime()) / (365.25 * 24 * 3600 * 1000))) : null,
    })),
    stats: { students: _count.students, teachers: _count.teacherProfiles },
  };
};

// ------------------------------------------------------------- one school

// the account created at activation, from the school's system super admin role
const findSuperAdmin = (schoolId: string) =>
  prisma.userRole
    .findFirst({
      where: { role: { schoolId, name: "SCHOOL_SUPER_ADMIN", isSystem: true } },
      orderBy: { createdAt: "asc" },
      select: {
        user: {
          select: { id: true, fullname: true, email: true, phone: true, isActive: true },
        },
      },
    })
    .then((userRole) => userRole?.user ?? null);

/** A school with its super admin, how many are using it, and its enabled modules. */
const getSchoolById = async (schoolId: string) => {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    include: { package: { select: { id: true, code: true, name: true, maxStudents: true, monthlyPrice: true, isActive: true } } },
  });
  if (!school) throw new AppError("School not found", httpStatus.NOT_FOUND);

  const [superAdmin, activeStudents, activeTeachers, schoolModules] = await Promise.all([
    findSuperAdmin(schoolId),
    countActiveStudents(prisma, schoolId),
    prisma.teacherProfile.count({ where: { schoolId, status: { in: ["ACTIVE", "ON_LEAVE"] } } }),
    prisma.schoolModule.findMany({
      where: { schoolId, isEnabled: true },
      select: { module: { select: { code: true, name: true, type: true } } },
      orderBy: { module: { name: "asc" } },
    }),
  ]);

  return {
    ...(await withFileUrls(school, ["logo", "favicon"])),
    superAdmin,
    stats: { activeStudents, activeTeachers },
    modules: schoolModules.map((sm) => sm.module),
    // the package's price for the school's plan (after its discount), and whether it has more
    // active students than the package allows (a downgrade: it can't admit more until under it)
    subscription: school.package
      ? {
          price: priceOf(school.package, school.subscriptionPlan, school.discount),
          overLimit: school.package.maxStudents !== null && activeStudents > school.package.maxStudents,
        }
      : null,
  };
};

const updateSchool = async (schoolId: string, data: UpdateSchoolPayload) => {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { id: true, email: true, activationDate: true, packageId: true, institutionType: true },
  });
  if (!school) throw new AppError("School not found", httpStatus.NOT_FOUND);

  const typeChanges = data.institutionType !== undefined && data.institutionType !== school.institutionType;
  if (typeChanges) await assertTypeChange(schoolId, school.institutionType, data.institutionType!);

  // another package: one that is switched on (staying on a switched-off one is fine)
  if (data.packageId && data.packageId !== school.packageId) await assertChoosablePackage(prisma, data.packageId);

  if (data.email && data.email !== school.email) {
    // the super admin logs in with this email; changing only the school's copy would split them
    if (school.activationDate) {
      throw new AppError(
        "The school email is its super admin's login, so it can't change after activation",
        httpStatus.BAD_REQUEST,
      );
    }
    const [emailTaken, emailUsedByUser] = await Promise.all([
      prisma.school.findFirst({ where: { email: data.email, NOT: { id: schoolId } }, select: { id: true } }),
      prisma.user.findUnique({ where: { email: data.email }, select: { id: true } }),
    ]);
    if (emailTaken) throw new AppError("Email is already in use by another school", httpStatus.CONFLICT);
    if (emailUsedByUser) {
      throw new AppError(
        "This email already belongs to a user account. Every school needs its own email address",
        httpStatus.CONFLICT,
      );
    }
  }

  if (data.phone) {
    const phoneTaken = await prisma.school.findFirst({
      where: { phone: data.phone, NOT: { id: schoolId } },
      select: { id: true },
    });
    if (phoneTaken) throw new AppError("Phone is already in use by another school", httpStatus.CONFLICT);
  }

  if (!typeChanges) return prisma.school.update({ where: { id: schoolId }, data });
  return prisma.$transaction(async (tx) => {
    // school <-> college: the one track is renamed, with everything in it
    const from = tracksOf(school.institutionType);
    const to = tracksOf(data.institutionType!);
    if (from.length === 1 && to.length === 1) {
      await tx.schoolClass.updateMany({ where: { schoolId }, data: { track: to[0] } });
      await tx.academicYear.updateMany({ where: { schoolId }, data: { track: to[0] } });
    }
    return tx.school.update({ where: { id: schoolId }, data });
  });
};

/*
 * Changing what an institution teaches:
 * - school <-> college (one track to the other): allowed; its classes and years move along.
 * - one track -> both: allowed; the new track starts empty.
 * - both -> one track: only when the track it gives up has no classes and no years.
 */
const assertTypeChange = async (schoolId: string, from: InstitutionType, to: InstitutionType) => {
  const dropped = tracksOf(from).filter((t) => !tracksOf(to).includes(t));
  if (tracksOf(from).length === 1 || dropped.length === 0) return;
  const [classes, years] = await Promise.all([
    prisma.schoolClass.count({ where: { schoolId, track: { in: dropped } } }),
    prisma.academicYear.count({ where: { schoolId, track: { in: dropped } } }),
  ]);
  if (classes > 0 || years > 0) {
    const what = dropped[0] === "COLLEGE" ? "college" : "school";
    throw new AppError(
      `This institution still has ${classes} ${what} class(es) and ${years} ${what} year(s). Remove or move them first`,
      httpStatus.CONFLICT,
    );
  }
};

/*
 * Which status changes are allowed. PENDING -> ACTIVE is /activate (it creates
 * the super admin); ACTIVE here means reactivating a school that was active
 * before. Suspended, inactive and expired schools can't log in or open their
 * site, since auth checks the status on every request.
 */
const STATUS_CHANGES: Record<SchoolStatus, ChangeableSchoolStatus[]> = {
  PENDING: ["INACTIVE"],
  ACTIVE: ["SUSPENDED", "INACTIVE"],
  SUSPENDED: ["ACTIVE", "INACTIVE"],
  INACTIVE: ["ACTIVE"],
  EXPIRED: ["ACTIVE", "INACTIVE"],
};

const changeSchoolStatus = async (schoolId: string, status: ChangeableSchoolStatus) => {
  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { status: true, activationDate: true },
  });
  if (!school) throw new AppError("School not found", httpStatus.NOT_FOUND);

  if (school.status === status) {
    throw new AppError(`School is already ${status.toLowerCase()}`, httpStatus.BAD_REQUEST);
  }
  if (status === "ACTIVE" && !school.activationDate) {
    throw new AppError(
      "This school has never been activated. Activate it to create its super admin",
      httpStatus.BAD_REQUEST,
    );
  }
  if (!STATUS_CHANGES[school.status].includes(status)) {
    throw new AppError(
      `A ${school.status.toLowerCase()} school can't be changed to ${status.toLowerCase()}`,
      httpStatus.BAD_REQUEST,
    );
  }

  return prisma.school.update({ where: { id: schoolId }, data: { status } });
};

/**
 * A new password for the school's super admin. Every session they have is ended.
 */
const resetSuperAdminPassword = async (schoolId: string, adminId: string) => {
  const school = await prisma.school.findUnique({ where: { id: schoolId }, select: { id: true } });
  if (!school) throw new AppError("School not found", httpStatus.NOT_FOUND);

  const superAdmin = await findSuperAdmin(schoolId);
  if (!superAdmin) {
    throw new AppError("This school has no super admin yet. Activate it first", httpStatus.BAD_REQUEST);
  }

  const temporaryPassword = PasswordUtils.generateTemporaryPassword();
  const passwordHash = await PasswordUtils.hashPassword(temporaryPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: superAdmin.id },
      data: { password: passwordHash, tokensValidAfter: new Date() },
    }),
    prisma.refreshToken.deleteMany({ where: { userId: superAdmin.id } }),
  ]);
  await logPasswordChange(prisma, { targetUserId: superAdmin.id, schoolId, source: "PLATFORM", changedById: adminId, generated: true });

  return {
    superAdmin: { id: superAdmin.id, fullname: superAdmin.fullname, email: superAdmin.email },
    temporaryPassword,
  };
};

// ------------------------------------------------------------------ branding

type BrandingImage = "logo" | "favicon";

/* A school's logo (512 px WebP) or favicon (64 px PNG): stores the new one, drops the old. */
const setBrandingImage = async (schoolId: string, kind: BrandingImage, upload: Buffer) => {
  const school = await prisma.school.findUnique({ where: { id: schoolId }, select: { logo: true, favicon: true } });
  if (!school) throw new AppError("School not found", httpStatus.NOT_FOUND);

  const image = await processImage(upload, kind);
  // shown on the school website: the public bucket
  const key = fileKey(`schools/${schoolId}`, kind, image.extension, { public: true });
  await putFile(key, image.body, image.contentType);

  const updated = await prisma.school.update({
    where: { id: schoolId },
    data: { [kind]: key },
    select: { id: true, logo: true, favicon: true },
  });
  await deleteFile(school[kind]);
  return withFileUrls(updated, ["logo", "favicon"]);
};

const removeBrandingImage = async (schoolId: string, kind: BrandingImage) => {
  const school = await prisma.school.findUnique({ where: { id: schoolId }, select: { logo: true, favicon: true } });
  if (!school) throw new AppError("School not found", httpStatus.NOT_FOUND);

  const updated = await prisma.school.update({
    where: { id: schoolId },
    data: { [kind]: null },
    select: { id: true, logo: true, favicon: true },
  });
  await deleteFile(school[kind]);
  return withFileUrls(updated, ["logo", "favicon"]);
};

export const SchoolService = {
  setBrandingImage,
  removeBrandingImage,
  createSchool,
  activateSchool,
  getAllSchools,
  getPublicSite,
  getSchoolById,
  updateSchool,
  changeSchoolStatus,
  resetSuperAdminPassword,
};