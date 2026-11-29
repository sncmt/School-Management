import { z } from "zod";
import { trackSchema } from "../../shared/academicYears";

export const ID_CARD_TEMPLATES = ["CLASSIC", "MODERN", "MINIMAL", "BOLD", "ELEGANT"] as const;

/*
 * The ID card design. Every field has a default, so a school that never saved one (or
 * saved it before a field existed) still gets a complete design. Texts left out fall
 * back to the school's language in the service.
 */
export const idCardSettingsSchema = z.object({
  // all portrait, each its own design
  template: z.enum(ID_CARD_TEMPLATES).default("CLASSIC"),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Choose a colour")
    .default("#1e3a8a"),
  // the language printed on the cards (labels and names); left out = the school's language
  language: z.enum(["EN", "BN"]).optional(),
  showLogo: z.boolean().default(true),
  showAdmissionNo: z.boolean().default(false),
  // the back: the school's contacts, this text and the signature line
  showBack: z.boolean().default(true),
  // the card's texts in both languages; the card prints the ones of its language. Left out:
  // the address is the school's own, the note and the signature label the defaults
  addressEn: z.string().trim().max(300).optional(),
  addressBn: z.string().trim().max(300).optional(),
  backTextEn: z.string().trim().max(300).optional(),
  backTextBn: z.string().trim().max(300).optional(),
  signatureLabelEn: z.string().trim().max(40).optional(),
  signatureLabelBn: z.string().trim().max(40).optional(),
});

/* Designs saved before the texts came in two languages: one note and one signature label. */
export const legacyIdCardTextSchema = z.object({
  backText: z.string().optional(),
  signatureLabel: z.string().optional(),
});

export type IdCardSettings = z.output<typeof idCardSettingsSchema>;

const cardsQuery = z.object({
  // left out: the current year (of the class's or section's track, or of this track)
  academicYearId: z.string().trim().min(1).optional(),
  track: trackSchema.optional(),
  classId: z.string().trim().min(1).optional(),
  sectionId: z.string().trim().min(1).optional(),
  enrollmentId: z.string().trim().min(1).optional(),
});

export const IdCardValidation = { saveSettings: idCardSettingsSchema.strict(), cardsQuery };

export type IdCardsQuery = z.infer<typeof cardsQuery>;
