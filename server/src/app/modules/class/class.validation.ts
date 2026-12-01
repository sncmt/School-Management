import { z } from "zod";
import { trackSchema } from "../../shared/academicYears";
import { idSchema } from "../../shared/financeSchemas";

const name = z
  .string({ error: "Class name is required" })
  .trim()
  .min(1, "Class name is required")
  .max(50, "Class name cannot exceed 50 characters");

// the name in the other language ("ষষ্ঠ" for "Six"), for ID cards in that language; "" or null clears it
const nameAlt = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z.string().trim().max(50, "Class name cannot exceed 50 characters").nullable().optional(),
);

// orders the classes and drives promotion: Class 1 = 1 ... Class 12 = 12; the classes before
// Class 1 can go below zero (Playgroup -2, Nursery -1, KG 0)
const numericLevel = z
  .number({ error: "Level is required" })
  .int("Level must be a whole number")
  .min(-10, "Level cannot be less than -10")
  .max(30, "Level cannot be more than 30");

// school or college (an institution with both); the others get their one track
const createClass = z.object({ name, nameAlt, numericLevel, track: trackSchema.optional() });

// missing = leave as it is
const updateClass = z
  .strictObject({ name: name.optional(), nameAlt, numericLevel: numericLevel.optional(), track: trackSchema.optional() })
  .refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

const classIdParams = z.object({ classId: idSchema("Class id") });

const classQuery = z.object({
  // student counts are for this year; defaults to the current year
  academicYearId: z.string().trim().min(1).optional(),
  // only this track's classes (an institution with school and college classes)
  track: trackSchema.optional(),
});

export const ClassValidation = {
  createClass,
  updateClass,
  classIdParams,
  classQuery,
};
