"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/api/httpClient";
import type { ApiResponse } from "@/lib/api/types";
import { isBangla } from "@/lib/i18n/names";
import type { BloodGroup } from "./students";

// Mirrors server/src/app/modules/idCard.

// all portrait (54 x 85.6 mm), each its own design
export const ID_CARD_TEMPLATES = ["CLASSIC", "MODERN", "MINIMAL", "BOLD", "ELEGANT"] as const;
export type IdCardTemplate = (typeof ID_CARD_TEMPLATES)[number];

export type IdCardLanguage = "EN" | "BN";

export type IdCardSettings = {
  template: IdCardTemplate;
  accentColor: string;
  // the language printed on the cards (labels and names); the school's language until chosen
  language: IdCardLanguage;
  showLogo: boolean;
  showAdmissionNo: boolean;
  showBack: boolean;
  // the card's texts in both languages; a card prints the ones of its language.
  // address "": the school's own address
  addressEn: string;
  addressBn: string;
  backTextEn: string;
  backTextBn: string;
  signatureLabelEn: string;
  signatureLabelBn: string;
};

/** A text of the settings in the card's language ("backText" -> backTextEn or backTextBn). */
export const settingIn = (settings: IdCardSettings, field: "address" | "backText" | "signatureLabel", language: IdCardLanguage) =>
  settings[`${field}${language === "EN" ? "En" : "Bn"}`];

export type IdCardSchool = {
  // the head's signature for the signature line's label, in each language
  signatureImages?: { EN: string | null; BN: string | null };
  nameEn: string;
  nameBn: string | null;
  logo: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
};

export type IdCard = {
  id: string;
  rollNumber: string | null;
  // nameAlt: the name in the other language, for cards in that language
  class: { id: string; name: string; nameAlt: string | null; numericLevel: number };
  section: { id: string; name: string; nameAlt: string | null; isDefault: boolean };
  group: { id: string; nameEn: string | null; nameBn: string | null } | null;
  student: {
    id: string;
    nameEn: string;
    nameBn: string;
    fatherNameBn: string | null;
    fatherNameEn: string | null;
    bloodGroup: BloodGroup | null;
    admissionNo: string;
    photo: string | null;
    mobile: string | null;
  };
};

export type IdCardYear = { id: string; name: string; startDate: string; endDate: string };

export type IdCardData = { school: IdCardSchool | null; settings: IdCardSettings; academicYear: IdCardYear; cards: IdCard[] };

export type IdCardsQuery = { academicYearId?: string; classId?: string; sectionId?: string; enrollmentId?: string };

export const idCardsApi = {
  settings: async () => (await httpClient.get<ApiResponse<IdCardSettings>>("/id-card/settings")).data.data,
  school: async () => (await httpClient.get<ApiResponse<IdCardSchool>>("/id-card/school")).data.data,
  saveSettings: async (body: IdCardSettings) => (await httpClient.put<ApiResponse<IdCardSettings>>("/id-card/settings", body)).data.data,
  cards: async (params: IdCardsQuery) => (await httpClient.get<ApiResponse<IdCardData>>("/id-card", { params })).data.data,
};

const key = ["school", "idCards"] as const;

export const useIdCardSettings = () => useQuery({ queryKey: [...key, "settings"], queryFn: idCardsApi.settings });

// the school's name, logo and address, for the design previews
export const useIdCardSchool = () => useQuery({ queryKey: [...key, "school"], queryFn: idCardsApi.school, staleTime: 5 * 60_000 });

export const useIdCards = (query: IdCardsQuery, enabled = true) =>
  useQuery({ queryKey: [...key, "cards", query], queryFn: () => idCardsApi.cards(query), enabled });

export const useSaveIdCardSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: idCardsApi.saveSettings, onSuccess: () => queryClient.invalidateQueries({ queryKey: key }) });
};

/** "+8801712345678" -> "01712345678": the number as people write it. */
export const localMobile = (phone: string | null) => (phone ? phone.replace(/^\+88/, "") : null);

/*
 * The card's own words in each language. They come with the card, not from the website's
 * language, so a school's cards always print in the language it chose.
 */
export const ID_CARD_TEXT: Record<
  IdCardLanguage,
  Record<"title" | "father" | "class" | "section" | "roll" | "admissionNo" | "mobile" | "year" | "validFor" | "bloodGroup", string>
> = {
  EN: {
    title: "Student ID card",
    father: "Father",
    class: "Class",
    section: "Section",
    roll: "Roll",
    admissionNo: "Adm. no",
    mobile: "Mobile",
    year: "Year",
    validFor: "Academic year {year}",
    bloodGroup: "Blood group",
  },
  BN: {
    title: "শিক্ষার্থী পরিচয়পত্র",
    father: "পিতা",
    class: "শ্রেণি",
    section: "শাখা",
    roll: "রোল",
    admissionNo: "ভর্তি নং",
    mobile: "মোবাইল",
    year: "বর্ষ",
    validFor: "শিক্ষাবর্ষ {year}",
    bloodGroup: "রক্তের গ্রুপ",
  },
};


/*
 * A one-language field with an optional copy in the other language (father's name, class and
 * section names), in the card's language: the main value when it is written in that language,
 * else the other copy, else the main value. Mirrors inLanguage in server/src/app/shared/names.ts.
 */
export const inLanguage = (language: IdCardLanguage, main: string, alt: string | null | undefined) =>
  isBangla(main) === (language === "BN") ? main : alt?.trim() || main;
