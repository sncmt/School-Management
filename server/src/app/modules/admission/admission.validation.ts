import { z } from "zod";
import { AdmissionApplicationStatus, Gender, Religion } from "../../../../generated/prisma/enums";
import { bdPhoneSchema, emailSchema } from "../../utils/identity";
import { baseQuerySchema } from "../../utils/querySchema";

const required = (max: number) => z.string({ error: "Fill this in" }).trim().min(1, "Fill this in").max(max, `Keep it under ${max} characters`);

// left out or blank = not given
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters`)
    .optional()
    .transform((v) => v || undefined);

const dateOfBirth = z.iso
  .date("Enter the date of birth")
  .refine((v) => v >= "1950-01-01" && new Date(v) <= new Date(), "Check the date of birth");

// the public form
const apply = z.strictObject({
  nameEn: required(100),
  nameBn: optional(100),
  dateOfBirth,
  gender: z.enum(Gender, { error: "Choose one" }),
  religion: z.enum(Religion).optional(),
  // one of the school's classes, or (a school with none set up) the class as typed
  classId: optional(64),
  className: optional(60),
  birthRegNo: optional(30),
  previousSchool: optional(150),
  fatherName: required(100),
  motherName: required(100),
  guardianPhone: bdPhoneSchema,
  email: optional(150).pipe(emailSchema.optional()),
  address: required(300),
  // a field people never see: only bots fill it in
  website: optional(200),
});

const listQuery = baseQuerySchema.extend({
  status: z.enum(AdmissionApplicationStatus).optional(),
  classId: z.string().trim().min(1).max(64).optional(),
  year: z.string().trim().min(1).max(20).optional(),
});

const idParams = z.strictObject({ id: z.string().min(1).max(64) });

const updateStatus = z.strictObject({ status: z.enum(AdmissionApplicationStatus, { error: "Choose a status" }) });

export type ApplyPayload = z.infer<typeof apply>;
export type ApplicationListQuery = z.infer<typeof listQuery>;
export type UpdateStatusPayload = z.infer<typeof updateStatus>;

export const AdmissionValidation = { apply, listQuery, idParams, updateStatus };
