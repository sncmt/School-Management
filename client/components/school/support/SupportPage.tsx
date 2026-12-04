"use client";

import { Check, Copy, Mail, MessageCircle, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHero } from "@/components/layout/PageHero";
import { Button } from "@/components/ui/button";
import { useSchoolMe } from "@/lib/auth/hooks";
import { useLocalizedName } from "@/lib/i18n/names";
import { displayPhone, localPhone, whatsappLink } from "@/lib/marketing/company";

/**
 * How the school reaches SNCMT (the school super admin only; the menu shows it to no one else):
 * a WhatsApp chat with the school's name already typed, a call, and an email when the platform
 * has one, then what to put in a message so it is answered quickly, the school's code among it.
 */
export function SupportPage({ whatsapp, phone, email }: { whatsapp: string; phone: string; email: string | null }) {
  const t = useTranslations("school.support");
  const me = useSchoolMe();
  const name = useLocalizedName();
  const [copied, setCopied] = useState(false);

  if (me && !me.isSuperAdmin) return <p className="py-12 text-center text-sm text-muted-foreground">{t("superAdminOnly")}</p>;

  const school = me ? name(me.school) : "";
  const code = me?.school.subdomain ?? "";
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // no clipboard (an old browser, a page not in focus): the code is on screen to read out
    }
  };

  return (
    <div className="space-y-2">
      <PageHero title={t("title")} description={t("description")} />

      <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        {/* the ways to reach SNCMT, WhatsApp first */}
        <section className="rounded-2xl border border-border/60 bg-card bg-[linear-gradient(170deg,color-mix(in_oklab,var(--brand-soft)_85%,var(--card))_0%,var(--card)_220px)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#25d366]/15 text-[#128c4a] dark:text-[#4ade80]">
              <MessageCircle className="size-7" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold">{t("whatsappTitle")}</h2>
              <p className="text-sm text-muted-foreground">{t("whatsappHint")}</p>
            </div>
          </div>
          <p className="mt-5 text-[2rem] leading-none font-bold tracking-tight text-navy tabular-nums">{displayPhone(whatsapp)}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild className="h-11 rounded-xl bg-[#128c4a] px-5 text-[15px] text-white hover:bg-[#0f7a40]">
              <a href={whatsappLink(whatsapp, t("message", { school }))} target="_blank" rel="noopener noreferrer">
                <MessageCircle /> {t("openWhatsapp")}
              </a>
            </Button>
            <Button asChild variant="outline" className="h-11 rounded-xl px-5 text-[15px]">
              <a href={`tel:${phone}`}>
                <Phone /> {t("call", { phone: localPhone(phone) })}
              </a>
            </Button>
            {email && (
              <Button asChild variant="outline" className="h-11 rounded-xl px-5 text-[15px]">
                <a href={`mailto:${email}`}>
                  <Mail /> {email}
                </a>
              </Button>
            )}
          </div>
        </section>

        {/* what to say, so the answer comes quickly */}
        <section className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
          <h2 className="text-base font-semibold">{t("tipsTitle")}</h2>
          <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-muted-foreground">
            {(["code", "where", "screenshot"] as const).map((tip, i) => (
              <li key={tip} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-navy">{i + 1}</span>
                <span>{t(`tips.${tip}`)}</span>
              </li>
            ))}
          </ol>
          {code && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border bg-muted/40 px-3 py-2.5">
              <span className="text-sm text-muted-foreground">{t("schoolCode")}</span>
              <code className="font-mono text-[15px] font-semibold">{code}</code>
              <Button variant="ghost" size="sm" className="ml-auto h-8" onClick={copyCode}>
                {copied ? <Check /> : <Copy />} {copied ? t("copied") : t("copy")}
              </Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
