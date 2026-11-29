import { z } from "zod";
import { trackSchema } from "../../shared/academicYears";
import { AdmissionType, BloodGroup, Gender, Religion, StudentStatus } from "../../../../generated/prisma/enums";
import { idSchema } from "../../shared/financeSchemas";
import { dateOnlySchema } from "../../shared/scheduleSchemas";
import { bdPhoneSchema, emailSchema } from "../../utils/identity";

// forms send "" for blank fields: treat that as "not provided" (or null on update)
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const name = (label: string) =>
  z.string({ error: `${label} is required!` }).trim().min(2, `${label} is required!`).max(150);

const dob = z.coerce.date().refine((d) => d.getTime() < Date.now(), "Date of birth must be in the past");
const admissionNo = z.string().trim().min(1).max(30);

// optional on create ("" and missing both mean not provided)
const opt = <T extends z.ZodType>(schema: T) => z.preprocess(blank, schema.optional());
// clearable on update (null or "" clears the field, missing leaves it alone)
const clearable = <T extends z.ZodType>(schema: T) => z.preprocess(blankToNull, schema.nullable().optional());

const text = (max: number) => z.string().trim().max(max);

export const rollNumber = z.string().trim().regex(/^[A-Za-z0-9-]{1,10}$/, "Roll number: letters, digits and dashes only (max 10)");

const enrollmentInput = z.object({
  // defaults to the school's current academic year
  academicYearId: opt(z.string().trim().min(1)),
  classId: idSchema("Class"),
  // left out for a class without sections: its whole-class section is used
  sectionId: opt(z.string().trim().min(1)),
  groupId: opt(z.string().trim().min(1)),
  rollNumber: opt(rollNumber),
  // new to the school this year (admission fee) or an old student (re-admission fee)
  admissionType: z.enum(AdmissionType).default("NEW"),
});

const createStudent = z.object({
  // leave out to have one generated, e.g. 20270001
  admissionNo: opt(admissionNo),
  // the day the student joined the school; left out = today. Students who were at the
  // school before it used this system get their real date (it may be years back).
  admissionDate: opt(dateOnlySchema),
  nameEn: name("English name"),
  nameBn: name("Bangla name"),
  gender: z.enum(Gender, { error: "Gender is required!" }),
  // optional; printed on the ID card
  bloodGroup: opt(z.enum(BloodGroup)),
  // the parents' names in Bangla and in English, each optional
  fatherNameBn: opt(text(150)),
  fatherNameEn: opt(text(150)),
  motherNameBn: opt(text(150)),
  motherNameEn: opt(text(150)),
  dob: opt(dob),
  // the family's login number; the account is created from it
  phone: opt(bdPhoneSchema),
  email: opt(emailSchema),
  whatsApp: opt(text(20)),
  presentAddress: opt(text(300)),
  permanentAddress: opt(text(300)),
  // required: it decides which religion subject the student takes
  religion: z.enum(Religion, { error: "Religion is required!" }),
  guardianName: opt(text(150)),
  guardianPhone: opt(bdPhoneSchema),
  enrollment: enrollmentInput,
});

// strictObject: unknown fields are rejected. Class/section/roll changes belong to
// the enrollment step, so sending `enrollment` here is an error.
const updateStudent = z
  .strictObject({
    admissionNo: admissionNo.optional(),
    // needs student:change_admission_date (checked in the controller)
    admissionDate: dateOnlySchema.optional(),
    nameEn: name("English name").optional(),
    nameBn: name("Bangla name").optional(),
    gender: z.enum(Gender).optional(),
    bloodGroup: clearable(z.enum(BloodGroup)),
    fatherNameBn: clearable(text(150)),
    fatherNameEn: clearable(text(150)),
    motherNameBn: clearable(text(150)),
    motherNameEn: clearable(text(150)),
    status: z.enum(StudentStatus).optional(),
    dob: clearable(dob),
    phone: clearable(bdPhoneSchema),
    email: clearable(emailSchema),
    whatsApp: clearable(text(20)),
    presentAddress: clearable(text(300)),
    permanentAddress: clearable(text(300)),
    // can be changed but not cleared
    religion: z.enum(Religion).optional(),
    guardianName: clearable(text(150)),
    guardianPhone: clearable(bdPhoneSchema),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

// the current year's placement inside the same class (another class is a promotion)
const changePlacement = z
  .strictObject({
    sectionId: idSchema("Section").optional(),
    groupId: clearable(z.string().trim().min(1)),
    rollNumber: clearable(rollNumber),
    // new or old this year; a change swaps the admission / re-admission fee
    admissionType: z.enum(AdmissionType).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

const studentIdParams = z.object({ studentId: idSchema("Student id") });

const listStudentsQuery = z.object({
  search: z.string().trim().min(1).optional(),
  status: z.enum(StudentStatus).optional(),
  gender: z.enum(Gender).optional(),
  religion: z.enum(Religion).optional(),
  // class/section/group filters use this year, or the current year when omitted
  academicYearId: z.string().trim().min(1).optional(),
  // with no year: that track's current year (the class's or section's track when one is given)
  track: trackSchema.optional(),
  classId: z.string().trim().min(1).optional(),
  sectionId: z.string().trim().min(1).optional(),
  groupId: z.string().trim().min(1).optional(),
  // new or old in that year
  admissionType: z.enum(AdmissionType).optional(),
  hasAccount: z.enum(["true", "false"]).optional(),
  // "true": the reply also counts each status under the other filters (the students page's cards)
  withStatusCounts: z.enum(["true", "false"]).optional(),
  // "roll": by roll number in the chosen (or current) year, for a class, section or group list
  sortBy: z.enum(["admissionNo", "nameEn", "createdAt", "roll"]).default("admissionNo"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// a student with no class this year into one (same fields as on admission)
const placeStudent = enrollmentInput;

export const StudentValidation = {
  placeStudent,
  createStudent,
  updateStudent,
  changePlacement,
  studentIdParams,
  listStudentsQuery,
};
export type PlaceStudentPayload = z.infer<typeof placeStudent>;
