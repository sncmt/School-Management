"use client";

import { ImageUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { ImageUpload } from "@/components/data/ImageUpload";
import { Skeleton } from "@/components/ui/skeleton";
import { useSchoolMe } from "@/lib/auth/hooks";
import { useRemoveBranding, useUploadBranding, type BrandingImage } from "@/lib/school/settings";

/** The school's logo and favicon, each with upload and remove. Saved at once. */
export function BrandingCard() {
  const t = useTranslations("school.settings.branding");
  const router = useRouter();
  const me = useSchoolMe();
  const upload = useUploadBranding();
  const remove = useRemoveBranding();
  const messages = { saved: t("saved"), removed: t("removed") };

  const item = (kind: BrandingImage, size: number) => (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold">{t(kind)}</h3>
        <p className="text-xs text-muted-foreground">{t(`${kind}Hint`)}</p>
      </div>
      <ImageUpload
        imageUrl={me?.school[kind] ?? null}
        size={size}
        alt={t(kind)}
        messages={messages}
        // refresh: the browser tab's icon comes from the server's render of the page
        onUpload={async (file, onProgress) => {
          await upload.mutateAsync({ kind, file, onProgress });
          router.refresh();
        }}
        onRemove={async () => {
          await remove.mutateAsync(kind);
          router.refresh();
        }}
      />
    </div>
  );

  return (
    <section className="rounded-2xl border border-border/70 bg-card">
      <header className="flex items-center gap-3 border-b px-5 py-4">
        <span className="flex size-9 items-center justify-center rounded-full bg-brand-soft text-brand">
          <ImageUp className="size-4" />
        </span>
        <div>
          <h2 className="font-semibold">{t("title")}</h2>
          <p className="text-xs text-muted-foreground">{t("hint")}</p>
        </div>
      </header>
      <div className="grid gap-7 p-5 md:grid-cols-2">
        {me ? (
          <>
            {item("logo", 96)}
            {item("favicon", 48)}
          </>
        ) : (
          <Skeleton className="h-32 w-full md:col-span-2" />
        )}
      </div>
    </section>
  );
}
