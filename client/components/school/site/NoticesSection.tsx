import { getTranslations } from "next-intl/server";
import { getPublicNotices } from "@/lib/publicNotices";
import { cn } from "@/lib/utils";
import { NoticeBoard } from "./NoticeBoard";
import styles from "./NoticesSection.module.css";
import { siteScrollMargin } from "./siteStyles";

/*
 * The homepage's notice board, as in the mockup: a megaphone and the heading, the newest notices
 * as rows and one featured notice beside them (NoticeBoard), with a quarter-circle in each corner
 * and a soft disc behind. --u is one design pixel: the section scales so that the board fits one
 * screen, and is 1px on a phone, where the pieces stack.
 */
export async function NoticesSection({ subdomain }: { subdomain: string }) {
  const [t, first] = await Promise.all([getTranslations("schoolHome.notices"), getPublicNotices(subdomain)]);

  return (
    <section id="notices" aria-labelledby="notices-title" className={cn(siteScrollMargin, styles.section)}>
      <i aria-hidden className={cn(styles.arc, styles.arcTop)} />
      <i aria-hidden className={cn(styles.arc, styles.arcBottom)} />
      <i aria-hidden className={styles.orb} />
      <NoticeBoard subdomain={subdomain} first={first} heading={t("boardTitle")} subtitle={t("subtitle")} headingId="notices-title" />
    </section>
  );
}
