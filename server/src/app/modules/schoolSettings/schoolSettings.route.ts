import express, { type Request, type Response } from "express";
import httpStatus from "http-status";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { AppError } from "../../errorHandler/AppError";
import validateRequest from "../../errorHandler/validateRequest";
import authenticate from "../../middlewares/auth";
import { superAdminOnly } from "../../middlewares/authorize";
import catchAsync from "../../shared/catchAsync";
import { imageUploadMiddleware, processImage } from "../../shared/imageUpload";
import sendResponse from "../../shared/sendResponse";
import { SchoolService } from "../school/school.service";
import { SITE_FACILITIES } from "../../shared/siteFacilities";
import { deleteFile, fileKey, putFile, withFileUrls } from "../../shared/storage";
import { videoUploadMiddleware } from "../../shared/videoUpload";

/*
 * A school's own settings, for its super admin: its logo and favicon, the accent colour and the
 * sidebar colour of its dashboard and public homepage, and the homepage's sections: the image slider's pictures, about
 * (words, a picture, a few facts), admission (requirements, dates, fees) and the gallery. Only the app's tested colours are
 * allowed: accents stay readable and never look like the green / red / amber of present, absent
 * and late; sidebars stay dark enough for their white text. null is the default (blue, navy).
 * The colours themselves live in the client (lib/theme/accents.ts): keep the lists in step.
 */
// NAVY is a school's default and is saved as null; BLUE is saved by name
export const ACCENT_COLORS = ["NAVY", "BLUE", "INDIGO", "VIOLET", "MAROON", "TEAL", "DEEP_TEAL", "SLATE", "GOLDEN", "CREAM"] as const;
// LIGHT (off-white) is the default and is saved as null; NAVY is saved by name
export const SIDEBAR_COLORS = ["LIGHT", "NAVY", "INDIGO", "TEAL", "OCEAN", "EMERALD", "PURPLE", "CHARCOAL"] as const;

const appearanceSelect = { accentColor: true, sidebarColor: true } as const;

// either or both; left out = unchanged
const updateAppearance = z
  .strictObject({
    accentColor: z.enum(ACCENT_COLORS, { error: "Choose one of the colours offered" }).nullable().optional(),
    sidebarColor: z.enum(SIDEBAR_COLORS, { error: "Choose one of the colours offered" }).nullable().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "Choose a colour" });

const router = express.Router();
router.use(authenticate("SCHOOL"), superAdminOnly);

router.get(
  "/appearance",
  catchAsync(async (req: Request, res: Response) => {
    const school = await prisma.school.findUniqueOrThrow({ where: { id: req.auth!.schoolId! }, select: appearanceSelect });
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Appearance retrieved", data: school });
  }),
);

router.patch(
  "/appearance",
  validateRequest({ body: updateAppearance }),
  catchAsync(async (req: Request, res: Response) => {
    const school = await prisma.school.update({ where: { id: req.auth!.schoolId! }, data: req.body, select: appearanceSelect });
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Appearance saved", data: school });
  }),
);

// ------------------------------------------------------------- logo and favicon

// one image in the "file" field (multipart); the platform admin's /school/:schoolId/logo does the same
for (const kind of ["logo", "favicon"] as const) {
  router.put(
    `/${kind}`,
    imageUploadMiddleware,
    catchAsync(async (req: Request, res: Response) => {
      const data = await SchoolService.setBrandingImage(req.auth!.schoolId!, kind, req.file!.buffer);
      sendResponse(res, { statusCode: httpStatus.OK, success: true, message: `School ${kind} saved`, data });
    }),
  );
  router.delete(
    `/${kind}`,
    catchAsync(async (req: Request, res: Response) => {
      const data = await SchoolService.removeBrandingImage(req.auth!.schoolId!, kind);
      sendResponse(res, { statusCode: httpStatus.OK, success: true, message: `School ${kind} removed`, data });
    }),
  );
}

// ------------------------------------------------------------- homepage slider

const MAX_SLIDES = 6;
const slideSelect = { id: true, image: true, caption: true, sortOrder: true } as const;

// blank = no caption
const caption = z
  .string()
  .trim()
  .max(120, "Keep the caption under 120 characters")
  .transform((v) => v || null);

const slideParams = z.strictObject({ id: z.string().min(1) });
const updateSlide = z.strictObject({ caption: caption.nullable() });
// every slide of the school, in the new order
const reorderSlides = z.strictObject({ ids: z.array(z.string().min(1)).min(1).max(MAX_SLIDES) });

const listSlides = async (schoolId: string) => {
  const slides = await prisma.schoolSlide.findMany({
    where: { schoolId },
    select: slideSelect,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return Promise.all(slides.map((slide) => withFileUrls(slide, ["image"])));
};

const findSlide = async (schoolId: string, id: string) => {
  const slide = await prisma.schoolSlide.findFirst({ where: { id, schoolId }, select: slideSelect });
  if (!slide) throw new AppError("Slide not found", httpStatus.NOT_FOUND);
  return slide;
};

router.get(
  "/slides",
  catchAsync(async (req: Request, res: Response) => {
    const data = await listSlides(req.auth!.schoolId!);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Slides retrieved", data });
  }),
);

// a new picture at the end, with an optional "caption" field beside the file
router.post(
  "/slides",
  imageUploadMiddleware,
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const text = caption.safeParse(req.body?.caption ?? "");
    if (!text.success) throw new AppError(text.error.issues[0].message, httpStatus.BAD_REQUEST);

    const [count, last] = await Promise.all([
      prisma.schoolSlide.count({ where: { schoolId } }),
      prisma.schoolSlide.findFirst({ where: { schoolId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } }),
    ]);
    if (count >= MAX_SLIDES) throw new AppError(`The slider holds up to ${MAX_SLIDES} pictures; remove one first`, httpStatus.CONFLICT);

    const image = await processImage(req.file!.buffer, "slide");
    const key = fileKey(`schools/${schoolId}/slides`, "slide", image.extension, { public: true });
    await putFile(key, image.body, image.contentType);
    await prisma.schoolSlide.create({ data: { schoolId, image: key, caption: text.data, sortOrder: (last?.sortOrder ?? -1) + 1 } });

    sendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: "Slide added", data: await listSlides(schoolId) });
  }),
);

router.patch(
  "/slides/:id",
  validateRequest({ params: slideParams, body: updateSlide }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const slide = await findSlide(schoolId, req.params.id as string);
    await prisma.schoolSlide.update({ where: { id: slide.id }, data: { caption: req.body.caption } });
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Slide saved", data: await listSlides(schoolId) });
  }),
);

router.put(
  "/slides/order",
  validateRequest({ body: reorderSlides }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const ids: string[] = req.body.ids;
    const current = await prisma.schoolSlide.findMany({ where: { schoolId }, select: { id: true } });
    const same = new Set(ids).size === ids.length && ids.length === current.length && current.every((s) => ids.includes(s.id));
    if (!same) throw new AppError("The slides have changed; reload the page and try again", httpStatus.CONFLICT);

    await prisma.$transaction(ids.map((id, sortOrder) => prisma.schoolSlide.update({ where: { id }, data: { sortOrder } })));
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Slides reordered", data: await listSlides(schoolId) });
  }),
);

router.delete(
  "/slides/:id",
  validateRequest({ params: slideParams }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const slide = await findSlide(schoolId, req.params.id as string);
    await prisma.schoolSlide.delete({ where: { id: slide.id } });
    await deleteFile(slide.image);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Slide removed", data: await listSlides(schoolId) });
  }),
);

// ------------------------------------------------------------- admission section

const MAX_ADMISSION_ROWS = 20;
const text = (max: number) => z.string().trim().min(1, "Fill in or remove the empty row").max(max, `Keep it under ${max} characters`);

// the whole section at once; empty lists hide that part (all empty hides the section)
const admissionBody = z.strictObject({
  requirements: z.array(text(200)).max(MAX_ADMISSION_ROWS),
  dates: z.array(z.strictObject({ label: text(100), value: text(100) })).max(MAX_ADMISSION_ROWS),
  fees: z
    .array(z.strictObject({ label: text(100), amount: z.number().int("Whole taka only").min(0).max(10_000_000) }))
    .max(MAX_ADMISSION_ROWS),
  // the year admission is open for ("2027", "2027-28"); blank = no "Admission open" button on the homepage
  openYear: z.string().trim().max(20, "Keep it under 20 characters").default(""),
});

const admissionSelect = { requirements: true, dates: true, fees: true, openYear: true } as const;
const NO_ADMISSION = { requirements: [], dates: [], fees: [], openYear: "" };

router.get(
  "/admission",
  catchAsync(async (req: Request, res: Response) => {
    const info = await prisma.admissionInfo.findUnique({ where: { schoolId: req.auth!.schoolId! }, select: admissionSelect });
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Admission retrieved", data: info ?? NO_ADMISSION });
  }),
);

router.put(
  "/admission",
  validateRequest({ body: admissionBody }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const data = req.body as z.infer<typeof admissionBody>;
    const info = await prisma.admissionInfo.upsert({ where: { schoolId }, create: { schoolId, ...data }, update: data, select: admissionSelect });
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Admission saved", data: info });
  }),
);

// ------------------------------------------------------------- about section

const MAX_FACTS = 4;
// a web address (http or https) with a real host name, or blank
const isWebAddress = (v: string) => {
  try {
    const url = new URL(v);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
  } catch {
    return false;
  }
};
const socialUrl = z
  .string()
  .trim()
  .max(300, "Keep it under 300 characters")
  .refine((v) => v === "" || isWebAddress(v), "Enter a full web address, starting with https://")
  .default("");
const aboutBody = z.strictObject({
  body: z.string().trim().max(3000, "Keep it under 3000 characters"),
  facts: z.array(z.strictObject({ label: text(40), value: text(40) })).max(MAX_FACTS, `Up to ${MAX_FACTS} facts`),
  // the short line above the school's name at the top of the homepage (blank = none)
  heroLine: z.string().trim().max(80, "Keep it under 80 characters").default(""),
  // the homepage's line under the school's name, and its footer line; blank = the app's default line
  tagline: z.string().trim().max(160, "Keep it under 160 characters").default(""),
  footerNote: z.string().trim().max(300, "Keep it under 300 characters").default(""),
  // the principal's message beside the about text (blank = none), their name and their title
  principalMessage: z.string().trim().max(1200, "Keep it under 1200 characters").default(""),
  principalName: z.string().trim().max(80, "Keep it under 80 characters").default(""),
  principalTitle: z.string().trim().max(60, "Keep it under 60 characters").default(""),
  // the school's pages elsewhere, as icons in the homepage's footer (blank = no icon)
  facebookUrl: socialUrl,
  youtubeUrl: socialUrl,
  instagramUrl: socialUrl,
});
const aboutSelect = {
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
} as const;
const NO_ABOUT = {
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
  facilities: [] as string[],
};

const readAbout = async (schoolId: string) => {
  const about = await prisma.schoolAbout.findUnique({ where: { schoolId }, select: aboutSelect });
    return about ? withFileUrls(about, ["image", "principalPhoto", "heroVideoUrl"]) : NO_ABOUT;
};

router.get(
  "/about",
  catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "About retrieved", data: await readAbout(req.auth!.schoolId!) });
  }),
);

// the words and the facts; the picture has its own routes
router.put(
  "/about",
  validateRequest({ body: aboutBody }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const data = req.body as z.infer<typeof aboutBody>;
    await prisma.schoolAbout.upsert({ where: { schoolId }, create: { schoolId, ...data }, update: data });
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "About saved", data: await readAbout(schoolId) });
  }),
);

// the homepage's "Our facilities": keys from the fixed list, in the order given (none = no section)
const facilitiesBody = z.strictObject({
  facilities: z.array(z.enum(SITE_FACILITIES)).max(SITE_FACILITIES.length).refine((keys) => new Set(keys).size === keys.length, "Each facility once"),
});

router.put(
  "/facilities",
  validateRequest({ body: facilitiesBody }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const { facilities } = req.body as z.infer<typeof facilitiesBody>;
    await prisma.schoolAbout.upsert({ where: { schoolId }, create: { schoolId, facilities }, update: { facilities } });
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Facilities saved", data: await readAbout(schoolId) });
  }),
);

// the homepage's video; heroVideoUrl holds its storage key (or a link pasted before uploads)
router.put(
  "/about/hero-video",
  videoUploadMiddleware,
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const key = fileKey(`schools/${schoolId}/hero`, "video", "mp4", { public: true });
    await putFile(key, req.file!.buffer, "video/mp4");
    const old = await prisma.schoolAbout.findUnique({ where: { schoolId }, select: { heroVideoUrl: true } });
    await prisma.schoolAbout.upsert({ where: { schoolId }, create: { schoolId, heroVideoUrl: key }, update: { heroVideoUrl: key } });
    if (old?.heroVideoUrl) await deleteFile(old.heroVideoUrl);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Video saved", data: await readAbout(schoolId) });
  }),
);

router.delete(
  "/about/hero-video",
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const old = await prisma.schoolAbout.findUnique({ where: { schoolId }, select: { heroVideoUrl: true } });
    if (old?.heroVideoUrl) {
      await prisma.schoolAbout.update({ where: { schoolId }, data: { heroVideoUrl: "" } });
      await deleteFile(old.heroVideoUrl);
    }
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Video removed", data: await readAbout(schoolId) });
  }),
);

router.post(
  "/about/image",
  imageUploadMiddleware,
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const image = await processImage(req.file!.buffer, "about");
    const key = fileKey(`schools/${schoolId}/about`, "about", image.extension, { public: true });
    await putFile(key, image.body, image.contentType);
    const old = await prisma.schoolAbout.findUnique({ where: { schoolId }, select: { image: true } });
    await prisma.schoolAbout.upsert({ where: { schoolId }, create: { schoolId, image: key }, update: { image: key } });
    if (old?.image) await deleteFile(old.image);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Picture saved", data: await readAbout(schoolId) });
  }),
);

router.delete(
  "/about/image",
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const old = await prisma.schoolAbout.findUnique({ where: { schoolId }, select: { image: true } });
    if (old?.image) {
      await prisma.schoolAbout.update({ where: { schoolId }, data: { image: null } });
      await deleteFile(old.image);
    }
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Picture removed", data: await readAbout(schoolId) });
  }),
);

// the principal's photo: a 400 px square, cropped to the face
router.post(
  "/about/principal-photo",
  imageUploadMiddleware,
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const image = await processImage(req.file!.buffer, "photo");
    const key = fileKey(`schools/${schoolId}/about`, "principal", image.extension, { public: true });
    await putFile(key, image.body, image.contentType);
    const old = await prisma.schoolAbout.findUnique({ where: { schoolId }, select: { principalPhoto: true } });
    await prisma.schoolAbout.upsert({ where: { schoolId }, create: { schoolId, principalPhoto: key }, update: { principalPhoto: key } });
    if (old?.principalPhoto) await deleteFile(old.principalPhoto);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Photo saved", data: await readAbout(schoolId) });
  }),
);

router.delete(
  "/about/principal-photo",
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const old = await prisma.schoolAbout.findUnique({ where: { schoolId }, select: { principalPhoto: true } });
    if (old?.principalPhoto) {
      await prisma.schoolAbout.update({ where: { schoolId }, data: { principalPhoto: null } });
      await deleteFile(old.principalPhoto);
    }
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Photo removed", data: await readAbout(schoolId) });
  }),
);

// ------------------------------------------------------------- gallery section

const MAX_GALLERY = 24;
const photoSelect = { id: true, image: true, caption: true, sortOrder: true } as const;
const reorderPhotos = z.strictObject({ ids: z.array(z.string().min(1)).min(1).max(MAX_GALLERY) });

const listPhotos = async (schoolId: string) => {
  const photos = await prisma.galleryPhoto.findMany({
    where: { schoolId },
    select: photoSelect,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return Promise.all(photos.map((photo) => withFileUrls(photo, ["image"])));
};

const findPhoto = async (schoolId: string, id: string) => {
  const photo = await prisma.galleryPhoto.findFirst({ where: { id, schoolId }, select: photoSelect });
  if (!photo) throw new AppError("Picture not found", httpStatus.NOT_FOUND);
  return photo;
};

router.get(
  "/gallery",
  catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Gallery retrieved", data: await listPhotos(req.auth!.schoolId!) });
  }),
);

// a new picture at the end, with an optional "caption" field beside the file
router.post(
  "/gallery",
  imageUploadMiddleware,
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const words = caption.safeParse(req.body?.caption ?? "");
    if (!words.success) throw new AppError(words.error.issues[0].message, httpStatus.BAD_REQUEST);

    const [count, last] = await Promise.all([
      prisma.galleryPhoto.count({ where: { schoolId } }),
      prisma.galleryPhoto.findFirst({ where: { schoolId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } }),
    ]);
    if (count >= MAX_GALLERY) throw new AppError(`The gallery holds up to ${MAX_GALLERY} pictures; remove one first`, httpStatus.CONFLICT);

    const image = await processImage(req.file!.buffer, "gallery");
    const key = fileKey(`schools/${schoolId}/gallery`, "photo", image.extension, { public: true });
    await putFile(key, image.body, image.contentType);
    await prisma.galleryPhoto.create({ data: { schoolId, image: key, caption: words.data, sortOrder: (last?.sortOrder ?? -1) + 1 } });

    sendResponse(res, { statusCode: httpStatus.CREATED, success: true, message: "Picture added", data: await listPhotos(schoolId) });
  }),
);

router.patch(
  "/gallery/:id",
  validateRequest({ params: slideParams, body: updateSlide }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const photo = await findPhoto(schoolId, req.params.id as string);
    await prisma.galleryPhoto.update({ where: { id: photo.id }, data: { caption: req.body.caption } });
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Picture saved", data: await listPhotos(schoolId) });
  }),
);

router.put(
  "/gallery/order",
  validateRequest({ body: reorderPhotos }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const ids: string[] = req.body.ids;
    const current = await prisma.galleryPhoto.findMany({ where: { schoolId }, select: { id: true } });
    const same = new Set(ids).size === ids.length && ids.length === current.length && current.every((p) => ids.includes(p.id));
    if (!same) throw new AppError("The gallery has changed; reload the page and try again", httpStatus.CONFLICT);

    await prisma.$transaction(ids.map((id, sortOrder) => prisma.galleryPhoto.update({ where: { id }, data: { sortOrder } })));
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Gallery reordered", data: await listPhotos(schoolId) });
  }),
);

router.delete(
  "/gallery/:id",
  validateRequest({ params: slideParams }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const photo = await findPhoto(schoolId, req.params.id as string);
    await prisma.galleryPhoto.delete({ where: { id: photo.id } });
    await deleteFile(photo.image);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Picture removed", data: await listPhotos(schoolId) });
  }),
);

// ------------------------------------------------------------- teachers section

// the teachers who can be on the homepage: those still working at the school
const WORKING = ["ACTIVE", "ON_LEAVE"] as const;
const MAX_SITE_TEACHERS = 40;

const siteTeachersBody = z.strictObject({
  // in the order they show; [] = no teachers section
  teacherIds: z
    .array(z.string().trim().min(1).max(64))
    .max(MAX_SITE_TEACHERS, `Up to ${MAX_SITE_TEACHERS} teachers`)
    .refine((ids) => new Set(ids).size === ids.length, "A teacher is listed twice"),
});

/* The school's working teachers: those on the homepage first (in their order), then the rest by name. */
const listSiteTeachers = async (schoolId: string) => {
  const teachers = await prisma.teacherProfile.findMany({
    where: { schoolId, status: { in: [...WORKING] } },
    orderBy: [{ siteOrder: { sort: "asc", nulls: "last" } }, { nameEn: "asc" }],
    select: { id: true, nameEn: true, nameBn: true, designation: true, photo: true, siteOrder: true },
  });
  return Promise.all(teachers.map((teacher) => withFileUrls(teacher, ["photo"])));
};

router.get(
  "/site-teachers",
  catchAsync(async (req: Request, res: Response) => {
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Teachers retrieved", data: await listSiteTeachers(req.auth!.schoolId!) });
  }),
);

// the whole list at once: who is on the homepage, and in what order
router.put(
  "/site-teachers",
  validateRequest({ body: siteTeachersBody }),
  catchAsync(async (req: Request, res: Response) => {
    const schoolId = req.auth!.schoolId!;
    const { teacherIds } = req.body as z.infer<typeof siteTeachersBody>;
    const found = await prisma.teacherProfile.count({ where: { schoolId, status: { in: [...WORKING] }, id: { in: teacherIds } } });
    if (found !== teacherIds.length) throw new AppError("Some of these teachers aren't working at this school", httpStatus.BAD_REQUEST);
    await prisma.$transaction([
      prisma.teacherProfile.updateMany({ where: { schoolId, siteOrder: { not: null } }, data: { siteOrder: null } }),
      ...teacherIds.map((id, i) => prisma.teacherProfile.update({ where: { id }, data: { siteOrder: i } })),
    ]);
    sendResponse(res, { statusCode: httpStatus.OK, success: true, message: "Homepage teachers saved", data: await listSiteTeachers(schoolId) });
  }),
);

export const schoolSettingsRoutes = router;
