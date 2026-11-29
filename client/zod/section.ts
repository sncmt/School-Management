import { z } from "zod";
import { toAsciiDigits } from "@/lib/i18n/digits";
import { schoolNameFields, type SchoolLanguage } from "./names";

// Mirrors the server's section.validation.ts.
// Messages are translation keys; <FormMessage> shows them in the current language.

/** A section name always starts with a capital letter: "a" -> "A", "blue" -> "Blue". */
export const capitalizeSectionName = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

/** The same for every name in "a, b; c" while it is typed: "A, B; C" (separators and spaces kept). */
export const capitalizeSectionNames = (text: string) =>
  text.replace(/(^|[,،;])(\s*)(\S)/g, (_, sep: string, space: string, first: string) => sep + space + first.toUpperCase());

/**
 * An input's onChange that capitalises as the person types, keeping the cursor where it was
 * (a controlled input given a new value would otherwise jump to the end).
 */
export const capitalizingChange =
  (capitalize: (text: string) => string, onChange: (value: string) => void) =>
  (e: { target: HTMLInputElement }) => {
    const el = e.target;
    const value = capitalize(el.value);
    if (value !== el.value) {
      const { selectionStart, selectionEnd } = el;
      el.value = value;
      el.setSelectionRange(selectionStart, selectionEnd);
    }
    onChange(value);
  };

const sectionName = z
  .string()
  .trim()
  .min(1, "validation.sectionNameRequired")
  .max(50, "validation.sectionNameTooLong")
  .transform(capitalizeSectionName);

/** "A, B , c" -> ["A", "B", "c"]; a Bangla comma (،) or a semicolon works too. */
export const splitSectionNames = (text: string) =>
  text
    .split(/[,،;]/)
    .map((n) => n.trim())
    .filter(Boolean);

const nameList = (required: boolean) =>
  z
    .string()
    .transform(splitSectionNames)
    .pipe(
      z
        .array(sectionName)
        .min(required ? 1 : 0, "validation.sectionNamesRequired")
        .max(20)
        // "A" and "a" are the same name
        .refine((names) => new Set(names.map((n) => n.toLowerCase())).size === names.length, "validation.sectionNamesRepeated"),
    );

/*
 * New sections: the names in English and in Bangla, each a list ("A, B" and "ক, খ", in the
 * same order). The list in the school's language is required (those are the section names);
 * the other is optional, but when given it needs a name for each section.
 */
export const addSectionsSchema = (language: SchoolLanguage) => {
  const main = language === "BN" ? "namesBn" : "namesEn";
  const other = language === "BN" ? "namesEn" : "namesBn";
  return z
    .object({
      classIds: z.array(z.string()).min(1, "validation.chooseClasses"),
      namesEn: nameList(language === "EN"),
      namesBn: nameList(language === "BN"),
    })
    .superRefine((v, ctx) => {
      if (v[other].length > 0 && v[other].length !== v[main].length) {
        ctx.addIssue({ code: "custom", path: [other], message: "validation.sectionNamesCount" });
      }
    })
    .transform((v) => ({
      classIds: v.classIds,
      names: v[main],
      ...(v[other].length > 0 ? { namesAlt: v[other] } : {}),
    }));
};

/* A section's name in English and in Bangla; the one in the school's language is required. */
export const renameSectionSchema = (language: SchoolLanguage) => z.object(schoolNameFields(language, 50));

// <input type="time"> gives "HH:mm", or "" when empty
const time = z.string().regex(/^(\d{2}:\d{2})?$/);

export const sectionSettingsSchema = z
  .object({
    classTeacherMembershipId: z.string(), // "" = none
    capacity: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : Number(toAsciiDigits(v))))
      .pipe(
        z
          .number("validation.capacityInvalid")
          .int("validation.capacityInvalid")
          .min(1, "validation.capacityInvalid")
          .max(500, "validation.capacityInvalid")
          .nullable(),
      ),
    startTime: time,
    endTime: time,
    periodTemplateId: z.string(), // "" = none
  })
  .refine((v) => !v.startTime === !v.endTime, { path: ["endTime"], message: "validation.bothTimes" })
  .refine((v) => !v.startTime || !v.endTime || v.endTime > v.startTime, {
    path: ["endTime"],
    message: "validation.endTimeAfterStart",
  });

export type AddSectionsInput = z.input<ReturnType<typeof addSectionsSchema>>;
export type AddSectionsValues = z.output<ReturnType<typeof addSectionsSchema>>;
export type SectionSettingsInput = z.input<typeof sectionSettingsSchema>;
export type SectionSettingsValues = z.output<typeof sectionSettingsSchema>;
