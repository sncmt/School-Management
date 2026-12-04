"use client";

import { Building2, Check, GalleryHorizontalEnd, GraduationCap, ImageUp, Images,Info, Palette, UsersRound, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSchoolMe } from "@/lib/auth/hooks";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { useAppearance, useSaveAppearance } from "@/lib/school/settings";
import {
  ACCENT_COLORS,
  accentSwatch,
  accentSwatchText,
  applySchoolColors,
  DEFAULT_ACCENT,
  asAccent,
  asSidebar,
  SIDEBAR_COLORS,
  sidebarSwatch,
  sidebarSwatchText,
  SUGGESTED_ACCENT,
  type AccentColor,
  type SchoolColors,
  type SidebarColor,
} from "@/lib/theme/accents";
import { cn } from "@/lib/utils";
import { AboutCard } from "./AboutCard";
import { AdmissionCard } from "./AdmissionCard";
import { BrandingCard } from "./BrandingCard";
import { FacilitiesCard } from "./FacilitiesCard";
import { SiteTeachersCard } from "./SiteTeachersCard";
import { PhotoListCard } from "./PhotoListCard";
import { PageHero } from "@/components/layout/PageHero";

// the settings, a tab each: the colours and the logo, then the homepage's parts in its own order
const TABS: { name: string; icon: LucideIcon; card: () => ReactNode }[] = [
  { name: "appearance", icon: Palette, card: () => <AppearanceCard /> },
  { name: "branding", icon: ImageUp, card: () => <BrandingCard /> },
  { name: "slides", icon: Images, card: () => <PhotoListCard list="slides" /> },
  { name: "about", icon: Info, card: () => <AboutCard /> },
  { name: "teachers", icon: UsersRound, card: () => <SiteTeachersCard /> },
  { name: "facilities", icon: Building2, card: () => <FacilitiesCard /> },
  { name: "admission", icon: GraduationCap, card: () => <AdmissionCard /> },
  { name: "gallery", icon: GalleryHorizontalEnd, card: () => <PhotoListCard list="gallery" icon={GalleryHorizontalEnd} /> },
];

/**
 * The school's own settings (super admin only): the colours of its site, its logo and favicon,
 * and each part of its homepage, a tab each. The open tab is in the address (/settings?tab=about), so a reload or a
 * link returns to it. Every tab stays mounted while hidden, so an unsaved edit in one survives a
 * look at another.
 */
export function SchoolSettingsPage() {
  const t = useTranslations("school.settings");
  const me = useSchoolMe();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const asked = params.get("tab");
  const tab = TABS.some((x) => x.name === asked) ? asked! : TABS[0].name;
  const setTab = (next: string) => {
    const query = new URLSearchParams(params);
    if (next === TABS[0].name) query.delete("tab");
    else query.set("tab", next);
    const qs = query.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  if (me && !me.isSuperAdmin) return <p className="py-12 text-center text-sm text-muted-foreground">{t("superAdminOnly")}</p>;

  return (
    <div className="space-y-2">
      <PageHero title={t("title")} description={t("description")} />
      <Tabs value={tab} onValueChange={setTab} className="gap-2">
        <TabsList variant="strip">
          {TABS.map(({ name, icon: Icon }) => (
            <TabsTrigger key={name} value={name}>
              <Icon />
              {t(`tabs.${name}` as "tabs.appearance")}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map(({ name, card }) => (
          <TabsContent key={name} value={name} forceMount className="data-[state=inactive]:hidden">
            {card()}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

type Colors = { accent: AccentColor; sidebar: SidebarColor };

function AppearanceCard() {
  const t = useTranslations("school.settings.appearance");
  const describeError = useErrorMessage();
  const appearance = useAppearance();
  const save = useSaveAppearance();
  const saved: Colors | undefined = appearance.data
    ? { accent: asAccent(appearance.data.accentColor) ?? DEFAULT_ACCENT, sidebar: asSidebar(appearance.data.sidebarColor) ?? "LIGHT" }
    : undefined;
  const [picked, setPicked] = useState<Partial<Colors>>({});
  const chosen: Colors | undefined = saved && { ...saved, ...picked };
  const changed = !!chosen && !!saved && (chosen.accent !== saved.accent || chosen.sidebar !== saved.sidebar);

  // leaving the page with colours tried but not saved: back to the saved ones
  const savedRef = useRef<SchoolColors | null>(null);
  useEffect(() => {
    savedRef.current = saved ?? null;
  });
  useEffect(
    () => () => {
      if (savedRef.current) applySchoolColors(savedRef.current);
    },
    [],
  );

  // try a colour: the whole page (sidebar included) shows it at once
  const pick = (patch: Partial<Colors>) => {
    if (!saved) return;
    const next = { ...saved, ...picked, ...patch };
    setPicked({ ...picked, ...patch });
    applySchoolColors(next);
  };

  const submit = () =>
    chosen &&
    save.mutate(
      { accentColor: chosen.accent === DEFAULT_ACCENT ? null : chosen.accent, sidebarColor: chosen.sidebar === "LIGHT" ? null : chosen.sidebar },
      {
        onSuccess: () => {
          setPicked({});
          toast.success(t("saved"));
        },
        onError: (e) => toast.error(describeError(e)),
      },
    );

  const undo = () => {
    setPicked({});
    if (saved) applySchoolColors(saved);
  };

  const suggested = chosen ? SUGGESTED_ACCENT[chosen.sidebar] : undefined;

  return (
    <section className="rounded-2xl border border-border/70 bg-card">
      <header className="flex items-center gap-3 border-b px-5 py-4">
        <span className="flex size-9 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Palette className="size-4" />
        </span>
        <div>
          <h2 className="font-semibold">{t("cardTitle")}</h2>
          <p className="text-xs text-muted-foreground">{t("cardHint")}</p>
        </div>
      </header>

      <div className="space-y-7 p-5">
        {appearance.isPending || !chosen ? (
          appearance.isError ? (
            <p className="text-sm text-muted-foreground">{describeError(appearance.error)}</p>
          ) : (
            <Skeleton className="h-48 w-full" />
          )
        ) : (
          <>
            <Swatches
              title={t("sidebar.title")}
              hint={t("sidebar.hint")}
              options={SIDEBAR_COLORS.map((key) => ({
                key,
                color: sidebarSwatch(key),
                text: sidebarSwatchText(key),
                label: t(`sidebar.colors.${key}`),
                isDefault: key === "LIGHT",
              }))}
              value={chosen.sidebar}
              onChange={(sidebar) => pick({ sidebar: sidebar as SidebarColor })}
            />

            <div className="space-y-3">
              <Swatches
                title={t("accent.title")}
                hint={t("accent.hint")}
                options={ACCENT_COLORS.map((key) => ({ key, color: accentSwatch(key), text: accentSwatchText(key), label: t(`accent.colors.${key}`), isDefault: key === DEFAULT_ACCENT }))}
                value={chosen.accent}
                onChange={(accent) => pick({ accent: accent as AccentColor })}
              />
              {suggested && suggested !== chosen.accent && (
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {t("suggestion", { sidebar: t(`sidebar.colors.${chosen.sidebar}`), accent: t(`accent.colors.${suggested}`) })}
                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => pick({ accent: suggested })}>
                    {t("useSuggestion")}
                  </Button>
                </p>
              )}
            </div>

            <Preview />

            <p className="text-xs text-muted-foreground">{t("note")}</p>

            <div className="flex justify-end gap-2">
              {changed && (
                <Button variant="ghost" onClick={undo} disabled={save.isPending}>
                  {t("undo")}
                </Button>
              )}
              <Button onClick={submit} disabled={!changed || save.isPending}>
                {t("save")}
              </Button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/* A row of colour choices. */
function Swatches({
  title,
  hint,
  options,
  value,
  onChange,
}: {
  title: string;
  hint: string;
  options: { key: string; color: string; text?: string; label: string; isDefault: boolean }[];
  value: string;
  onChange: (key: string) => void;
}) {
  const t = useTranslations("school.settings.appearance");
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5" role="radiogroup" aria-label={title}>
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={value === o.key}
            onClick={() => onChange(o.key)}
            className={cn("flex items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50", value === o.key && "border-brand ring-1 ring-brand")}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full text-white shadow-inner ring-1 ring-black/10 ring-inset" style={{ background: o.color, color: o.text }}>
              {value === o.key && <Check className="size-4" />}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium">{o.label}</span>
              {o.isDefault && <span className="block text-xs text-muted-foreground">{t("default")}</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* The two together, as the app draws them: a sliver of the menu (its current page in the accent) beside a card. */
function Preview() {
  const t = useTranslations("school.settings.appearance");
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{t("preview")}</p>
      <div className="flex overflow-hidden rounded-lg border">
        <div className="school-menu w-36 shrink-0 space-y-1.5 border-r border-sidebar-border bg-sidebar p-3 text-[15px] text-sidebar-foreground">
          <div className="pb-1 text-[12px] font-semibold tracking-wider text-sidebar-foreground/60 uppercase">{t("previewMenu")}</div>
          <div className="rounded-md bg-sidebar-active px-2 py-1.5 font-semibold text-sidebar-active-foreground ring-1 ring-sidebar-foreground/15 ring-inset">
            {t("previewActive")}
          </div>
          <div className="px-2 py-1.5 text-sidebar-foreground/80">{t("previewOther")}</div>
          <div className="px-2 py-1.5 text-sidebar-foreground/80">{t("previewOther2")}</div>
        </div>
        <div className="min-w-0 flex-1 space-y-3 bg-canvas p-3">
          <div className="overflow-hidden rounded-md border bg-card">
            <div className="bg-brand-soft px-3 py-2 text-[13px] font-bold tracking-wider text-navy uppercase">{t("previewTable")}</div>
            <div className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
              <span className="truncate">{t("previewRow")}</span>
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand">{t("previewBadge")}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* drawn as the app draws them: a button, an active tab, a link */}
            <span className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">{t("previewButton")}</span>
            <span className="rounded-lg bg-navy px-3 py-1.5 text-sm font-semibold text-navy-foreground">{t("previewTab")}</span>
            <span className="text-sm font-medium text-brand underline underline-offset-4">{t("previewLink")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
