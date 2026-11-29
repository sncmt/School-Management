import { useLocale } from "next-intl";
import { useCallback } from "react";
import type { Locale } from "@/i18n/config";

export type BilingualName = { nameEn?: string | null; nameBn?: string | null };

/** A record's name in the given language, falling back to the other one when it's empty. */
export const pickName = (item: BilingualName, locale: Locale) =>
  (locale === "bn" ? item.nameBn || item.nameEn : item.nameEn || item.nameBn) ?? "";

/** `name(subject)` -> the subject's name in the current language. */
export const useLocalizedName = () => {
  const locale = useLocale();
  return useCallback((item: BilingualName) => pickName(item, locale), [locale]);
};

/** Whether the text is written in Bangla (has Bangla letters). */
export const isBangla = (text: string) => /[ঀ-৿]/.test(text);

/*
 * Class and section names are stored as `name`, in the school's language (what every page
 * shows), and `nameAlt`, the other language (for ID cards in it). Their forms ask for an
 * English and a Bangla name instead: toEnBn puts each stored value in the box of the script
 * it is written in, and fromEnBn turns the two boxes back into name / nameAlt.
 */
export const toEnBn = (name: string | null | undefined, alt: string | null | undefined) => {
  const main = name ?? "";
  const other = alt ?? "";
  return isBangla(main) || (!main && isBangla(other)) ? { nameEn: other, nameBn: main } : { nameEn: main, nameBn: other };
};

export const fromEnBn = (language: "EN" | "BN", nameEn: string | null | undefined, nameBn: string | null | undefined) => {
  const en = nameEn?.trim() ?? "";
  const bn = nameBn?.trim() ?? "";
  return language === "BN" ? { name: bn, nameAlt: en || null } : { name: en, nameAlt: bn || null };
};
