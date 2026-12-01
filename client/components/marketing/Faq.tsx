import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { companyContact, whatsappLink } from "@/lib/marketing/company";
import { contactHref } from "@/lib/marketing/packages";
import { headIn } from "@/lib/marketing/reveal";
import { cn } from "@/lib/utils";
import s from "./Faq.module.css";
import { FaqList } from "./FaqList";
import { HP_PAGE } from "./MarketingHeader";
import { RevealOnScroll } from "./RevealOnScroll";
import { WhatsAppGlyph } from "./WhatsAppGlyph";

// the questions, in order (marketing.faq.items.*)
const QUESTIONS = ["start", "sms", "online", "tracks", "safety", "custom", "app"] as const;

/*
 * Questions people ask before they start, on white: a centred heading, then a clay card for
 * anything else (WhatsApp, or a message; a reply being typed) beside the questions, which open one
 * at a time (FaqList). On a narrow screen the card moves under the questions. Styles: Faq.module.css.
 */
export async function Faq() {
  const [t, tFloating] = await Promise.all([getTranslations("marketing.faq"), getTranslations("marketing.floating")]);
  const chat = whatsappLink(companyContact.whatsapp, tFloating("whatsappText"));

  return (
    <section id="faq" aria-labelledby="faq-title" className={cn("hp-sans", s.section)}>
      <RevealOnScroll className={cn(HP_PAGE, s.head)}>
        <h2 id="faq-title" {...headIn(0)}>
          {t("title")}
        </h2>
        <p {...headIn(1)}>{t("subtitle")}</p>
      </RevealOnScroll>

      <div className={cn(HP_PAGE, s.grid)}>
        <div className={s.side}>
          <div className={s.ask}>
            {/* a question, and a reply being typed */}
            <div className={s.chat} aria-hidden>
              <p className={cn(s.bubble, s.me)}>{t("chatQuestion")}</p>
              <p className={cn(s.bubble, s.you)}>
                <span className={s.dots}>
                  <i />
                  <i />
                  <i />
                </span>
              </p>
            </div>
            <p className={s.askTitle}>{t("askTitle")}</p>
            <p className={s.askBody}>{t("askBody")}</p>
            <div className={s.acts}>
              <a href={chat} target="_blank" rel="noopener noreferrer" className={s.wa}>
                <WhatsAppGlyph />
                {t("askWhatsapp")}
              </a>
              <Link href={contactHref()} className={s.toForm}>
                {t("askForm")}
                <ArrowRight aria-hidden strokeWidth={2.2} />
              </Link>
            </div>
          </div>
        </div>

        <FaqList items={QUESTIONS.map((key) => ({ key, q: t(`items.${key}.q`), a: t(`items.${key}.a`) }))} />
      </div>
    </section>
  );
}
