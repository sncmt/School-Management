"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormError } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { applyServerErrors } from "@/lib/auth/formErrors";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { useRenameSection, type Section } from "@/lib/school/sections";
import { fromEnBn, toEnBn } from "@/lib/i18n/names";
import type { NamesInput, NamesOutput } from "@/zod/names";
import { capitalizeSectionName, renameSectionSchema } from "@/zod/section";
import { NameFields, useSchoolLanguage } from "../NameFields";

export function RenameSectionDialog({ section, onClose }: { section: Section | null; onClose: () => void }) {
  const t = useTranslations("school.sections.renameDialog");
  return (
    <Dialog open={!!section} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          {section?.isDefault && <DialogDescription>{t("defaultNote")}</DialogDescription>}
        </DialogHeader>
        {section && <RenameForm key={section.id} section={section} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function RenameForm({ section, onDone }: { section: Section; onDone: () => void }) {
  const t = useTranslations("school.sections.renameDialog");
  const tCommon = useTranslations("common");
  const describeError = useErrorMessage();
  const rename = useRenameSection();
  const language = useSchoolLanguage();
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm<NamesInput, unknown, NamesOutput>({
    resolver: zodResolver(renameSectionSchema(language)),
    // each saved name in the box of its language; the automatic section's "Default" isn't a name anyone chose
    defaultValues: toEnBn(section.isDefault ? "" : section.name, section.nameAlt),
  });

  const onSubmit = form.handleSubmit(async ({ nameEn, nameBn }) => {
    setFormError(null);
    // the name in the school's language is the section's name; the other one its ID-card copy
    const { name, nameAlt } = fromEnBn(language, nameEn, nameBn);
    try {
      await rename.mutateAsync({ sectionId: section.id, name, nameAlt });
      toast.success(t("renamed", { name }));
      onDone();
    } catch (error) {
      setFormError(applyServerErrors(error, form.setError, ["nameEn", "nameBn"], describeError));
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={formError} />
        {/* the school's language first and required: the name every page shows */}
        <NameFields control={form.control} labels={{ nameEn: t("nameEn"), nameBn: t("nameBn") }} onType={capitalizeSectionName} autoFocus />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone} disabled={rename.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" disabled={rename.isPending}>
            {rename.isPending ? t("saving") : t("save")}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
