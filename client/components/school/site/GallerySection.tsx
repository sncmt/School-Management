import { getTranslations } from "next-intl/server";
import type { SchoolSite } from "@/lib/site";
import { cn } from "@/lib/utils";
import { GalleryBoard } from "./GalleryBoard";
import styles from "./GallerySection.module.css";
import { siteScrollMargin } from "./siteStyles";

/*
 * The homepage's gallery: the school's pictures as a mosaic that opens like shutters, each one
 * opening full size in a dark viewer. The first six make the mosaic (it takes the shape of however
 * many there are); "View all photos" adds the rest beneath it. Pictures and captions come from
 * Settings → Gallery; colours are the school's accent.
 */
export async function GallerySection({ photos }: { photos: SchoolSite["gallery"] }) {
  const t = await getTranslations("schoolHome.gallery");
  return (
    <section id="gallery" aria-labelledby="gallery-title" className={cn(siteScrollMargin, styles.section)}>
      <GalleryBoard
        photos={photos}
        title={t("title")}
        subtitle={t("subtitle")}
        labels={{
          viewAll: t("viewAll"),
          viewFewer: t("viewFewer"),
          open: t("open", { number: "{number}" }),
          openNamed: t("openNamed", { caption: "{caption}" }),
          counter: t("counter", { current: "{current}", total: "{total}" }),
          previous: t("previous"),
          next: t("next"),
          close: t("close"),
        }}
      />
    </section>
  );
}
