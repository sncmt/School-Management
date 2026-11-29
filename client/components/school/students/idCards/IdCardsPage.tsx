"use client";

import { Check, Printer, RotateCcw, Save } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useCan, useSchoolMe } from "@/lib/auth/hooks";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { currentYearOf, useAcademicYears, yearsOfTrack } from "@/lib/school/academicYears";
import { classesOfTrack, useClasses } from "@/lib/school/classes";
import { useTrack } from "@/lib/school/tracks";
import { TrackSwitch } from "@/components/school/years/TrackSwitch";
import { ID_CARD_TEMPLATES, useIdCards, useIdCardSchool, useIdCardSettings, useSaveIdCardSettings, type IdCard, type IdCardSettings, type IdCardYear } from "@/lib/school/idCards";
import { cn } from "@/lib/utils";
import { IdCardPrint, PER_SHEET } from "./IdCardPrint";
import { IdCardBack, IdCardFront } from "./IdCardTemplates";
import { PageHero } from "@/components/layout/PageHero";

const ALL = "all";
const PREVIEW = 6;
const COLOURS = ["#1e3a8a", "#0f766e", "#166534", "#7c2d12", "#7e22ce", "#be123c", "#111827", "#b45309"];

/** Student ID cards: print them by class and section, and choose the school's design. */
export function IdCardsPage() {
  const t = useTranslations("school.idCards");
  const can = useCan();
  return (
    <div className="space-y-2">
      <PageHero title={t("title")} description={t("description")} />
      <Tabs defaultValue="print" className="gap-2">
        <TabsList variant="strip">
          <TabsTrigger value="print">{t("tabs.print")}</TabsTrigger>
          <TabsTrigger value="design">{t("tabs.design")}</TabsTrigger>
        </TabsList>
        <TabsContent value="print">
          <PrintTab />
        </TabsContent>
        <TabsContent value="design">
          <DesignTab canManage={can("student:update")} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ------------------------------------------------------------------- print

function PrintTab() {
  const t = useTranslations("school.idCards.print");
  const describeError = useErrorMessage();
  const format = useFormatter();
  const years = useAcademicYears();
  const classes = useClasses();
  const [yearId, setYearId] = useState<string | undefined>();
  const [classId, setClassId] = useState<string>(ALL);
  const [sectionId, setSectionId] = useState<string>(ALL);
  const [withBacks, setWithBacks] = useState(true);

  // school or college (an institution with both): its years and classes
  const { track, setTrack: switchTrack } = useTrack();
  const setTrack = (next: typeof track) => {
    switchTrack(next);
    setYearId(undefined);
    setClassId(ALL);
    setSectionId(ALL);
  };
  const yearList = yearsOfTrack(years.data, track);
  const classList = classesOfTrack(classes.data?.items, track);
  const shownYear = (yearId && yearList.some((y) => y.id === yearId) ? yearId : undefined) ?? currentYearOf(yearList, track)?.id;
  const sections = classList.find((c) => c.id === classId)?.sections.filter((s) => !s.isDefault) ?? [];
  const cards = useIdCards(
    {
      ...(shownYear ? { academicYearId: shownYear } : {}),
      ...(classId !== ALL ? { classId } : {}),
      ...(classId !== ALL && sectionId !== ALL ? { sectionId } : {}),
    },
    // the whole school at once only when a class is chosen or the school is small
    classId !== ALL || classList.length <= 3,
  );
  const data = cards.data;
  const sheets = data ? Math.ceil(data.cards.length / PER_SHEET) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <TrackSwitch value={track} onChange={setTrack} className="self-end" />
        {yearList.length > 1 && (
          <Select value={shownYear} onValueChange={setYearId}>
            <SelectTrigger className="w-36" label={t("year")} required>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearList.map((y) => (
                <SelectItem key={y.id} value={y.id}>
                  {y.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select
          value={classId}
          onValueChange={(v) => {
            setClassId(v);
            setSectionId(ALL);
          }}
        >
          <SelectTrigger className="w-40" label={t("class")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allClasses")}</SelectItem>
            {classList.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {sections.length > 0 && (
          <Select value={sectionId} onValueChange={setSectionId}>
            <SelectTrigger className="w-36" label={t("section")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("allSections")}</SelectItem>
              {sections.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {data?.settings.showBack && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Switch checked={withBacks} onCheckedChange={setWithBacks} />
              {t("withBacks")}
            </label>
          )}
          <Button onClick={() => window.print()} disabled={!data || data.cards.length === 0}>
            <Printer /> {t("print")}
          </Button>
        </div>
      </div>

      {classId === ALL && classList.length > 3 ? (
        <p className="rounded-2xl border border-border/70 bg-card p-8 text-center text-sm text-muted-foreground">{t("chooseClass")}</p>
      ) : cards.isPending ? (
        <Skeleton className="h-72" />
      ) : cards.error ? (
        <p className="rounded-2xl border border-border/70 bg-card p-8 text-center text-sm text-muted-foreground">{describeError(cards.error)}</p>
      ) : data!.cards.length === 0 ? (
        <p className="rounded-2xl border border-border/70 bg-card p-8 text-center text-sm text-muted-foreground">{t("none")}</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t("count", { cards: format.number(data!.cards.length), sheets: format.number(sheets) })}
            {withBacks && data!.settings.showBack && ` · ${t("duplexHint")}`}
            {` · ${t("printHint")}`}
          </p>
          <div className="flex flex-wrap gap-4 rounded-md bg-muted/40 p-4">
            {data!.cards.slice(0, PREVIEW).map((card) => (
              <IdCardFront key={card.id} school={data!.school} settings={data!.settings} year={data!.academicYear} card={card} />
            ))}
            {data!.settings.showBack && <IdCardBack school={data!.school} settings={data!.settings} year={data!.academicYear} />}
          </div>
          {data!.cards.length > PREVIEW && <p className="text-xs text-muted-foreground">{t("more", { count: data!.cards.length - PREVIEW })}</p>}
          <IdCardPrint data={data!} withBacks={withBacks} />
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ design

function DesignTab({ canManage }: { canManage: boolean }) {
  const describeError = useErrorMessage();
  const settings = useIdCardSettings();
  if (settings.isPending) return <Skeleton className="h-96" />;
  if (settings.error) return <p className="py-8 text-center text-sm text-muted-foreground">{describeError(settings.error)}</p>;
  return <Designer key={settings.dataUpdatedAt} saved={settings.data} canManage={canManage} />;
}

/* A made-up student for the previews, with every name in both languages so either card language shows fully. */
const useSample = (): { card: IdCard; year: IdCardYear } => ({
  card: {
    id: "sample",
    rollNumber: "12",
    class: { id: "c", name: "Eight", nameAlt: "অষ্টম", numericLevel: 8 },
    section: { id: "s", name: "A", nameAlt: "ক", isDefault: false },
    group: null,
    student: {
      id: "st",
      nameEn: "Ayesha Rahman",
      nameBn: "আয়েশা রহমান",
      fatherNameBn: "আব্দুর রহমান",
      fatherNameEn: "Abdur Rahman",
      bloodGroup: "B_POS",
      admissionNo: "2026-0045",
      photo: null,
      mobile: "+8801712345678",
    },
  },
  year: { id: "y", name: String(new Date().getFullYear()), startDate: "", endDate: "" },
});

function Designer({ saved, canManage }: { saved: IdCardSettings; canManage: boolean }) {
  const t = useTranslations("school.idCards.design");
  const describeError = useErrorMessage();
  const me = useSchoolMe();
  const save = useSaveIdCardSettings();
  const sample = useSample();
  const [s, setS] = useState(saved);
  // the preview: enlarged to read on screen, or at the card's real printed size
  const [actualSize, setActualSize] = useState(false);
  const set = <K extends keyof IdCardSettings>(k: K, v: IdCardSettings[K]) => setS((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  // the real school (with its address) once loaded; the login's name and logo until then
  const schoolInfo = useIdCardSchool();
  const school = schoolInfo.data ?? (me ? { ...me.school, address: null, phone: null, email: null, website: null } : null);

  return (
    <div className="space-y-5">
      {/* the templates, each drawn with the current colour */}
      <section className="space-y-2">
        <h2 className="font-semibold">{t("templates")}</h2>
        <div className="flex flex-wrap gap-4">
          {ID_CARD_TEMPLATES.map((template) => {
            const on = s.template === template;
            return (
              <button
                key={template}
                type="button"
                disabled={!canManage}
                onClick={() => set("template", template)}
                aria-pressed={on}
                className={cn("flex flex-col items-center gap-2 rounded-2xl border border-border/70 bg-card p-3 transition-colors disabled:cursor-default", on ? "border-primary ring-2 ring-primary" : canManage && "hover:bg-muted/50")}
              >
                <IdCardFront school={school} settings={{ ...s, template }} year={sample.year} card={sample.card} />
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  {on && <Check className="size-4 text-primary" />}
                  {t(`names.${template}`)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* side by side only when the settings still get room: the enlarged preview is ~780px wide */}
      <div
        className={cn(
          "grid gap-5",
          actualSize ? "xl:grid-cols-[minmax(22rem,1fr)_auto]" : "min-[1600px]:grid-cols-[minmax(24rem,1fr)_auto]",
        )}
      >
        <section className="min-w-0 space-y-4 rounded-2xl border border-border/70 bg-card p-5">
          {/* the language printed on the cards, whatever language the website is in */}
          <div className="space-y-2">
            <Label>{t("language")}</Label>
            <div className="inline-flex rounded-lg border bg-muted/60 p-0.5 text-sm font-medium">
              {(["BN", "EN"] as const).map((language) => (
                <button
                  key={language}
                  type="button"
                  disabled={!canManage}
                  onClick={() => set("language", language)}
                  aria-pressed={s.language === language}
                  className={cn("rounded-md px-3 py-1", s.language === language ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}
                >
                  {language === "BN" ? "বাংলা" : "English"}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{t("languageHint")}</p>
          </div>
          <div className="space-y-2">
            <Label>{t("colour")}</Label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOURS.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={!canManage}
                  onClick={() => set("accentColor", c)}
                  aria-label={c}
                  aria-pressed={s.accentColor === c}
                  className={cn("size-7 rounded-full ring-offset-2 ring-offset-card", s.accentColor === c && "ring-2 ring-foreground")}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={s.accentColor}
                disabled={!canManage}
                onChange={(e) => set("accentColor", e.target.value)}
                aria-label={t("customColour")}
                className="h-7 w-10 cursor-pointer rounded border bg-transparent"
              />
            </div>
          </div>
          {(["showLogo", "showAdmissionNo", "showBack"] as const).map((k) => (
            <label key={k} className="flex cursor-pointer items-start justify-between gap-4 text-sm">
              <span>
                <span className="font-medium">{t(k)}</span>
                <span className="block text-xs text-muted-foreground">{t(`${k}Hint`)}</span>
              </span>
              <Switch checked={s[k]} disabled={!canManage} onCheckedChange={(v) => set(k, v)} />
            </label>
          ))}
          {/* the card's texts in both languages: a card prints the ones of its language */}
          <div className="space-y-4 border-t pt-4">
            <div>
              <h3 className="text-sm font-semibold">{t("texts")}</h3>
              <p className="text-xs text-muted-foreground">{t("textsHint")}</p>
            </div>
            <BilingualField
              label={t("address")}
              hint={t("addressHint")}
              values={[s.addressEn, s.addressBn]}
              placeholder={school?.address ?? ""}
              maxLength={300}
              disabled={!canManage}
              onChange={(en, bn) => setS((x) => ({ ...x, addressEn: en, addressBn: bn }))}
            />
            {s.showBack && (
              <>
                <BilingualField
                  label={t("backText")}
                  values={[s.backTextEn, s.backTextBn]}
                  maxLength={300}
                  multiline
                  disabled={!canManage}
                  onChange={(en, bn) => setS((x) => ({ ...x, backTextEn: en, backTextBn: bn }))}
                />
                <BilingualField
                  label={t("signatureLabel")}
                  values={[s.signatureLabelEn, s.signatureLabelBn]}
                  maxLength={40}
                  disabled={!canManage}
                  onChange={(en, bn) => setS((x) => ({ ...x, signatureLabelEn: en, signatureLabelBn: bn }))}
                />
              </>
            )}
          </div>
          {canManage && (
            <div className="flex gap-2 pt-2">
              <Button
                disabled={!dirty || save.isPending}
                onClick={() => save.mutate(s, { onSuccess: () => toast.success(t("saved")), onError: (e) => toast.error(describeError(e)) })}
              >
                <Save /> {save.isPending ? t("saving") : t("save")}
              </Button>
              <Button variant="outline" disabled={!dirty || save.isPending} onClick={() => setS(saved)}>
                <RotateCcw /> {t("undo")}
              </Button>
            </div>
          )}
        </section>

        {/* the chosen design, front and back */}
        <section className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{t("preview")}</h2>
            <div className="inline-flex rounded-lg border bg-muted/60 p-0.5 text-[13px] font-medium">
              {([false, true] as const).map((actual) => (
                <button
                  key={String(actual)}
                  type="button"
                  onClick={() => setActualSize(actual)}
                  aria-pressed={actualSize === actual}
                  className={cn("rounded-md px-2.5 py-1", actualSize === actual ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}
                >
                  {t(actual ? "previewActual" : "previewEnlarged")}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border bg-muted/40 p-4">
            {/* zoom only enlarges this preview on screen; printed cards stay 54 x 85.6 mm */}
            <div className={cn("flex flex-wrap justify-center gap-4", !actualSize && "[zoom:1.35] sm:[zoom:1.75]")}>
              <IdCardFront school={school} settings={s} year={sample.year} card={sample.card} />
              {s.showBack && <IdCardBack school={school} settings={s} year={sample.year} />}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t(actualSize ? "previewActualNote" : "previewEnlargedNote")}</p>
        </section>
      </div>
    </div>
  );
}

/* One card text in English and Bangla, side by side (stacked on a phone). */
function BilingualField({
  label,
  hint,
  values: [en, bn],
  placeholder,
  maxLength,
  multiline,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  values: [string, string];
  placeholder?: string;
  maxLength: number;
  multiline?: boolean;
  disabled?: boolean;
  onChange: (en: string, bn: string) => void;
}) {
  const fields = [
    { lang: "en", tag: "English", value: en, set: (v: string) => onChange(v, bn) },
    { lang: "bn", tag: "বাংলা", value: bn, set: (v: string) => onChange(en, v) },
  ] as const;
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="grid gap-2 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.lang} className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">{f.tag}</span>
            {multiline ? (
              <Textarea lang={f.lang} rows={3} maxLength={maxLength} value={f.value} placeholder={placeholder} disabled={disabled} aria-label={`${label} (${f.tag})`} onChange={(e) => f.set(e.target.value)} />
            ) : (
              <Input lang={f.lang} maxLength={maxLength} value={f.value} placeholder={placeholder} disabled={disabled} aria-label={`${label} (${f.tag})`} onChange={(e) => f.set(e.target.value)} />
            )}
          </div>
        ))}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
