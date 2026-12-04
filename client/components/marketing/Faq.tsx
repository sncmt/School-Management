import { getTranslations } from "next-intl/server";
import { headIn } from "@/lib/marketing/reveal";
import { cn } from "@/lib/utils";
import s from "./Faq.module.css";
import { FaqList } from "./FaqList";
import { HP_PAGE } from "./MarketingHeader";
import { RevealOnScroll } from "./RevealOnScroll";

// the questions, in order (marketing.faq.items.*)
const QUESTIONS = ["start", "sms", "online", "tracks", "safety", "custom", "app"] as const;

/*
 * Questions people ask before they start, on white: a centred heading, then the questions in one
 * centred column, which open one at a time (FaqList). Styles: Faq.module.css.
 */
export async function Faq() {
  const t = await getTranslations("marketing.faq");

  return (
    <section id="faq" aria-labelledby="faq-title" className={cn("hp-sans", s.section)}>
      <RevealOnScroll className={cn(HP_PAGE, s.head)}>
        <h2 id="faq-title" {...headIn(0)}>
          {t("title")}
        </h2>
        <p {...headIn(1)}>{t("subtitle")}</p>
      </RevealOnScroll>

      <div className={cn(HP_PAGE, s.grid)}>
        <FaqList items={QUESTIONS.map((key) => ({ key, q: t(`items.${key}.q`), a: t(`items.${key}.a`) }))} />
      </div>
    </section>
  );
}
