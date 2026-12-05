"use client";

import { Droplet, School, UserRound } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { SignatureImage } from "@/components/school/SignatureImage";
import { localizeDigits } from "@/lib/i18n/digits";
import { pickName, type BilingualName } from "@/lib/i18n/names";
import {
  ID_CARD_TEXT,
  inLanguage,
  localMobile,
  settingIn,
  type IdCard,
  type IdCardLanguage,
  type IdCardSchool,
  type IdCardSettings,
  type IdCardYear,
} from "@/lib/school/idCards";
import { bloodGroupLabel, fatherOf } from "@/lib/school/students";
import { cn } from "@/lib/utils";

/*
 * The ID card templates: all portrait, drawn at the real card size (CR80, 54 x 85.6 mm), so
 * the screen and the printout match. Every template shows the same things: the school with
 * its address, the photo, name, father's name, class, section, roll, mobile number and the
 * academic year; each in its own design.
 */

export const CARD_WIDTH = 54;
export const CARD_HEIGHT = 85.6;

export type CardProps = { school: IdCardSchool | null; settings: IdCardSettings; year: IdCardYear; card: IdCard };

type CardText = keyof (typeof ID_CARD_TEXT)["EN"];

/*
 * The card's words, names and digits in the card's own language (the school's choice), not
 * the website's: t() for its labels, name() for bilingual names, n() for digits (Bangla
 * digits on a Bangla card).
 */
function useCardText(settings: IdCardSettings) {
  const language: IdCardLanguage = settings.language ?? "BN";
  const n = (text: string) => (language === "BN" ? localizeDigits(text) : text);
  return {
    language,
    n,
    t: (key: CardText, values?: { year: string }) => n(ID_CARD_TEXT[language][key].replace("{year}", values?.year ?? "")),
    name: (item: BilingualName) => pickName(item, language === "BN" ? "bn" : "en"),
  };
}

// text-left: the card looks the same wherever it is drawn (the template picker draws it inside a
// button, which centres text by default)
function Frame({ language, className, style, children }: { language: IdCardLanguage; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div
      lang={language === "BN" ? "bn" : "en"}
      // the website turns digits into Bangla when it is in Bangla; an English card keeps its own
      data-ascii-digits={language === "EN" ? "" : undefined}
      className={cn("relative shrink-0 overflow-hidden rounded-[3mm] bg-white text-left leading-tight text-neutral-900 ring-1 ring-neutral-300", className)}
      style={{ width: `${CARD_WIDTH}mm`, height: `${CARD_HEIGHT}mm`, ...style }}
    >
      {children}
    </div>
  );
}

function Logo({ school, size, light }: { school: IdCardSchool | null; size: string; light?: boolean }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full", light ? "bg-white" : "bg-neutral-100")} style={{ width: size, height: size }}>
      {school?.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed links to private storage
        <img src={school.logo} alt="" className="size-[85%] object-contain" />
      ) : (
        <School className="size-[60%] text-neutral-500" />
      )}
    </span>
  );
}

function Photo({
  card,
  language,
  width,
  height,
  className,
  style,
}: {
  card: IdCard;
  language: IdCardLanguage;
  width: string;
  height: string;
  className?: string;
  style?: CSSProperties;
}) {
  const blood = card.student.bloodGroup;
  const photo = (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden bg-neutral-100", className)} style={{ width, height, ...style }}>
      {card.student.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed links to private storage
        <img src={card.student.photo} alt="" className="size-full object-cover" />
      ) : (
        <UserRound className="size-1/2 text-neutral-400" />
      )}
    </span>
  );
  if (!blood) return photo;
  return (
    <span className="relative inline-flex shrink-0">
      {photo}
      {/* the blood group, on the photo's lower corner */}
      <span
        title={ID_CARD_TEXT[language].bloodGroup}
        className="absolute -right-[1.4mm] -bottom-[1.2mm] flex items-center gap-[0.3mm] rounded-full bg-red-600 py-[0.25mm] pr-[1.1mm] pl-[0.8mm] text-[5pt] leading-none font-bold text-white ring-[0.35mm] ring-white"
      >
        <Droplet className="size-[2mm] fill-current" strokeWidth={0} />
        {bloodGroupLabel(blood, language)}
      </span>
    </span>
  );
}

/* The school's name with its address under it (each kept to two lines). */
function SchoolName({
  school,
  settings,
  nameClass,
  addressClass,
  style,
}: {
  school: IdCardSchool | null;
  settings: IdCardSettings;
  nameClass: string;
  addressClass: string;
  style?: CSSProperties;
}) {
  const { name, n, language } = useCardText(settings);
  const address = settingIn(settings, "address", language) || school?.address;
  return (
    <div className="min-w-0">
      <div className={cn("line-clamp-2 font-bold", nameClass)} style={style}>
        {school ? name(school) : ""}
      </div>
      {address && <div className={cn("mt-[0.9mm] line-clamp-2", addressClass)}>{n(address)}</div>}
    </div>
  );
}

type Fact = { label: string; value: string };

/* The facts under the name; the year only where a template has no place of its own for it. */
function useFacts({ card, settings, year }: Pick<CardProps, "card" | "settings" | "year">, withYear = false): Fact[] {
  const { t, n, language } = useCardText(settings);
  return [
    { label: t("father"), value: pickName(fatherOf(card.student), language === "BN" ? "bn" : "en") || "—" },
    { label: t("class"), value: n(inLanguage(language, card.class.name, card.class.nameAlt)) },
    ...(card.section.isDefault ? [] : [{ label: t("section"), value: n(inLanguage(language, card.section.name, card.section.nameAlt)) }]),
    { label: t("roll"), value: n(card.rollNumber ?? "—") },
    ...(settings.showAdmissionNo ? [{ label: t("admissionNo"), value: n(card.student.admissionNo) }] : []),
    { label: t("mobile"), value: n(localMobile(card.student.mobile) ?? "—") },
    ...(withYear ? [{ label: t("year"), value: n(year.name) }] : []),
  ];
}

/* Label: value rows. */
function FactRows({ facts, size = "5.4pt", labelWidth = "11mm" }: { facts: Fact[]; size?: string; labelWidth?: string }) {
  return (
    <dl className="space-y-[1.1mm]" style={{ fontSize: size }}>
      {facts.map((f) => (
        <div key={f.label} className="flex gap-[1mm]">
          <dt className="shrink-0 text-neutral-500" style={{ width: labelWidth }}>
            {f.label}
          </dt>
          <dd className="min-w-0 truncate font-semibold">: {f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ------------------------------------------------------------------ fronts

/* A coloured header with the school, a framed photo in the middle, a coloured foot with the year. */
function Classic({ school, settings, year, card }: CardProps) {
  const { t, name, language } = useCardText(settings);
  const facts = useFacts({ card, settings, year });
  const accent = settings.accentColor;
  return (
    <Frame language={language}>
      <header className="flex h-[22mm] flex-col items-center px-[3mm] pt-[2mm] text-center text-white" style={{ backgroundColor: accent }}>
        {settings.showLogo && <Logo school={school} size="7mm" light />}
        <div className="mt-[1.3mm]">
          <SchoolName school={school} settings={settings} nameClass="text-[6.6pt]" addressClass="text-[4.5pt] opacity-90" />
        </div>
      </header>
      <div className="py-[0.7mm] text-center text-[5pt] font-semibold tracking-[0.22em] uppercase" style={{ color: accent, backgroundColor: `${accent}14` }}>
        {t("title")}
      </div>
      <div className="mt-[2mm] flex justify-center">
        <Photo card={card} language={language} width="19mm" height="23mm" className="rounded-[1mm] border-[0.5mm]" style={{ borderColor: accent }} />
      </div>
      <div className="mt-[1.2mm] mb-[2.4mm] line-clamp-2 px-[3mm] text-center text-[7.6pt] font-bold" style={{ color: accent }}>
        {name(card.student)}
      </div>
      <div className="mt-[1.2mm] px-[4mm]">
        <FactRows facts={facts} />
      </div>
      <footer className="absolute inset-x-0 bottom-0 flex h-[4.5mm] items-center justify-center text-[5.4pt] font-semibold text-white" style={{ backgroundColor: accent }}>
        {t("validFor", { year: year.name })}
      </footer>
    </Frame>
  );
}

/* A curved coloured top with the school, a round photo on the curve, the name centred. */
function Modern({ school, settings, year, card }: CardProps) {
  const { t, name, language } = useCardText(settings);
  const facts = useFacts({ card, settings, year });
  const accent = settings.accentColor;
  return (
    <Frame language={language}>
      <div className="absolute inset-x-0 top-0 h-[31mm] rounded-b-[50%_9mm]" style={{ backgroundColor: accent }} />
      <div className="relative flex flex-col items-center px-[3mm] pt-[2mm] text-center text-white">
        {settings.showLogo && <Logo school={school} size="6.5mm" light />}
        <div className="mt-[1mm]">
          <SchoolName school={school} settings={settings} nameClass="text-[6.4pt]" addressClass="text-[4.4pt] opacity-90" />
        </div>
        <div className="mt-[0.6mm] text-[4.6pt] tracking-[0.2em] uppercase opacity-90">{t("title")}</div>
      </div>
      <div className="absolute inset-x-0 top-[23.5mm] flex justify-center">
        <Photo card={card} language={language} width="21mm" height="21mm" className="rounded-full border-[0.8mm] border-white shadow" />
      </div>
      <div className="absolute inset-x-0 top-[46mm] px-[3.5mm] text-center">
        <div className="mb-[2.4mm] line-clamp-2 text-[7.8pt] font-bold" style={{ color: accent }}>
          {name(card.student)}
        </div>
        <div className="mt-[1.2mm] text-left">
          <FactRows facts={facts} labelWidth="10.5mm" />
        </div>
      </div>
      <footer className="absolute inset-x-0 bottom-0 flex h-[5mm] items-center justify-center text-[5.4pt] font-semibold text-white" style={{ backgroundColor: accent }}>
        {t("validFor", { year: year.name })}
      </footer>
    </Frame>
  );
}

/* White, a coloured stripe down the side, the photo beside the name, the year at the foot. */
function Minimal({ school, settings, year, card }: CardProps) {
  const { t, n, name, language } = useCardText(settings);
  const facts = useFacts({ card, settings, year }).filter((f) => f.label !== t("class") && f.label !== t("roll"));
  const accent = settings.accentColor;
  return (
    <Frame language={language} className="border-l-[3.5mm]" style={{ borderLeftColor: accent }}>
      <div className="flex h-full flex-col px-[3mm] pt-[3mm] pb-[2.5mm]">
        <header className="flex items-start gap-[2mm]">
          {settings.showLogo && <Logo school={school} size="7mm" />}
          <div className={cn("min-w-0", settings.showLogo && "mt-[1mm]")}>
            <SchoolName school={school} settings={settings} nameClass="text-[6.4pt]" addressClass="text-[4.4pt] text-neutral-500" style={{ color: accent }} />
          </div>
        </header>
        <div className="mt-[2mm] border-t pt-[1.2mm] text-[4.8pt] tracking-[0.2em] text-neutral-500 uppercase" style={{ borderColor: `${accent}55` }}>
          {t("title")}
        </div>
        <div className="mt-[1.8mm] flex gap-[2mm]">
          <Photo card={card} language={language} width="18mm" height="22mm" className="rounded-[1.5mm]" />
          <div className="min-w-0 flex-1">
            <div className="mb-[2.4mm] line-clamp-3 text-[8pt] font-bold">{name(card.student)}</div>
            <div className="mt-[1.5mm] space-y-[0.8mm] text-[5.4pt]">
              <div>
                <span className="text-neutral-500">{t("class")} </span>
                <span className="font-semibold">{n(inLanguage(language, card.class.name, card.class.nameAlt))}</span>
              </div>
              <div className="inline-block rounded px-[1.5mm] py-[0.3mm] font-bold text-white" style={{ backgroundColor: accent }}>
                {t("roll")} {n(card.rollNumber ?? "—")}
              </div>
            </div>
          </div>
        </div>
        <div className="mt-[2.5mm]">
          <FactRows facts={facts} />
        </div>
        <div className="mt-auto flex items-center gap-[1.5mm]">
          <span className="h-px flex-1" style={{ backgroundColor: `${accent}55` }} />
          <span className="text-[5.4pt] font-semibold" style={{ color: accent }}>
            {t("validFor", { year: year.name })}
          </span>
        </div>
      </div>
    </Frame>
  );
}

/* All in colour: the school on top, a white panel for the photo and the facts. */
function Bold({ school, settings, year, card }: CardProps) {
  const { t, n, name, language } = useCardText(settings);
  const facts = useFacts({ card, settings, year });
  const accent = settings.accentColor;
  return (
    <Frame language={language} style={{ backgroundColor: accent }}>
      <div className="flex flex-col items-center px-[3mm] pt-[2.2mm] text-center text-white">
        {settings.showLogo && <Logo school={school} size="6.5mm" light />}
        <div className="mt-[1mm]">
          <SchoolName school={school} settings={settings} nameClass="text-[6.4pt]" addressClass="text-[4.4pt] opacity-90" />
        </div>
      </div>
      <div className="absolute inset-x-[2.5mm] top-[25mm] bottom-[6.5mm] rounded-[2mm] bg-white" />
      <div className="absolute inset-x-0 top-[21mm] flex justify-center">
        <Photo card={card} language={language} width="19mm" height="23mm" className="rounded-[1.5mm] border-[0.7mm] border-white shadow" />
      </div>
      <div className="absolute inset-x-[4.5mm] top-[45.5mm]">
        <div className="mb-[2.4mm] line-clamp-2 text-center text-[7.6pt] font-bold" style={{ color: accent }}>
          {name(card.student)}
        </div>
        <div className="mt-[1mm]">
          <FactRows facts={facts} size="5.3pt" labelWidth="10.5mm" />
        </div>
      </div>
      <footer className="absolute inset-x-0 bottom-0 flex h-[6.5mm] flex-col items-center justify-center text-white">
        <span className="text-[4.6pt] tracking-[0.2em] uppercase opacity-90">{t("title")}</span>
        <span className="text-[6pt] font-bold">{n(year.name)}</span>
      </footer>
    </Frame>
  );
}

/* White with a coloured ribbon, the photo on a coloured block, the facts in small boxes. */
function Elegant({ school, settings, year, card }: CardProps) {
  const { t, n, name, language } = useCardText(settings);
  const facts = useFacts({ card, settings, year });
  const accent = settings.accentColor;
  return (
    <Frame language={language}>
      <div className="absolute inset-x-0 top-0 h-[1.2mm]" style={{ backgroundColor: accent }} />
      <header className="flex flex-col items-center px-[3mm] pt-[2.6mm] text-center">
        {settings.showLogo && <Logo school={school} size="7mm" />}
        <div className="mt-[1.3mm]">
          <SchoolName school={school} settings={settings} nameClass="text-[6.6pt]" addressClass="text-[4.4pt] text-neutral-500" style={{ color: accent }} />
        </div>
      </header>
      <div className="mt-[1.5mm] py-[0.8mm] text-center text-[5pt] font-semibold tracking-[0.25em] text-white uppercase" style={{ backgroundColor: accent }}>
        {t("title")}
      </div>
      <div className="mt-[2.5mm] flex justify-center">
        <div className="relative">
          <span className="absolute top-[1.2mm] left-[1.2mm] h-[23mm] w-[19mm] rounded-[1.5mm]" style={{ backgroundColor: `${accent}40` }} />
          <Photo card={card} language={language} width="19mm" height="23mm" className="relative rounded-[1.5mm] ring-[0.3mm] ring-white" />
        </div>
      </div>
      <div className="mt-[2mm] mb-[2.4mm] line-clamp-2 px-[3mm] text-center text-[7.6pt] font-bold">{name(card.student)}</div>
      <dl className="mt-[1.5mm] grid grid-cols-2 gap-[1.2mm] px-[3mm]">
        {facts.map((f) => (
          <div key={f.label} className="min-w-0 rounded-[0.8mm] px-[1.2mm] py-[0.5mm]" style={{ backgroundColor: `${accent}10` }}>
            <dt className="text-[3.9pt] tracking-wide text-neutral-500 uppercase">{f.label}</dt>
            <dd className="truncate text-[5.3pt] font-semibold">{f.value}</dd>
          </div>
        ))}
      </dl>
      <footer className="absolute inset-x-[4mm] bottom-[2mm] flex items-center gap-[1.5mm]">
        <span className="h-[0.3mm] flex-1" style={{ backgroundColor: accent }} />
        <span className="text-[5.4pt] font-semibold" style={{ color: accent }}>
          {n(year.name)}
        </span>
        <span className="h-[0.3mm] flex-1" style={{ backgroundColor: accent }} />
      </footer>
    </Frame>
  );
}

const FRONTS = { CLASSIC: Classic, MODERN: Modern, MINIMAL: Minimal, BOLD: Bold, ELEGANT: Elegant } as const;

export function IdCardFront(props: CardProps) {
  const Front = FRONTS[props.settings.template] ?? Classic;
  return <Front {...props} />;
}

// ------------------------------------------------------------------- back

/* The back, the same for every template: the school, its contacts, the note and a signature. */
export function IdCardBack({ school, settings, year }: Omit<CardProps, "card">) {
  const { t, n, language } = useCardText(settings);
  const accent = settings.accentColor;
  return (
    <Frame language={language}>
      <div className="absolute inset-x-0 top-0 h-[1.5mm]" style={{ backgroundColor: accent }} />
      <div className="flex h-full flex-col items-center px-[4mm] pt-[6mm] pb-[4mm] text-center">
        {settings.showLogo && <Logo school={school} size="10mm" />}
        <div className="mt-[1.6mm]">
          <SchoolName school={school} settings={settings} nameClass="text-[7pt]" addressClass="text-[5pt] text-neutral-600" style={{ color: accent }} />
        </div>
        <div className="mt-[0.6mm] space-y-[0.3mm] text-[5pt] text-neutral-600">
          {(school?.phone || school?.email) && <div>{n([school.phone && localMobile(school.phone), school.email].filter(Boolean).join(" · "))}</div>}
          {school?.website && <div>{school.website}</div>}
        </div>
        {settingIn(settings, "backText", language) && <p className="mt-[4mm] text-[5.3pt] leading-snug text-neutral-800">{n(settingIn(settings, "backText", language))}</p>}
        <div className="mt-auto flex w-full items-end justify-between gap-[3mm]">
          <span className="text-[5pt] text-neutral-500">{t("validFor", { year: year.name })}</span>
          <span className="relative min-w-[22mm] border-t border-neutral-500 pt-[0.4mm] text-center text-[5pt] text-neutral-700">
            <SignatureImage src={school?.signatureImages?.[language]} className="h-[5mm]" />
            {settingIn(settings, "signatureLabel", language)}
          </span>
        </div>
      </div>
    </Frame>
  );
}
