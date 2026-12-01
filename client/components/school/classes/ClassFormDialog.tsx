"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, type FieldPath } from "react-hook-form";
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { applyServerErrors } from "@/lib/auth/formErrors";
import { fromEnBn, toEnBn } from "@/lib/i18n/names";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import type { AcademicTrack } from "@/lib/school/academicYears";
import { useCreateClass, useUpdateClass, type SchoolClass } from "@/lib/school/classes";
import { useInstitutionTracks } from "@/lib/school/tracks";
import { TrackSwitch } from "@/components/school/years/TrackSwitch";
import { classFormSchema, type ClassFormInput, type ClassFormValues } from "@/zod/schoolSetup";
import { NameFields, useSchoolLanguage } from "../NameFields";

type Props = {
  open: boolean;
  // null: creating a new class
  schoolClass: SchoolClass | null;
  // suggested level for a new class: one above the highest
  nextLevel: number;
  onClose: () => void;
};

export function ClassFormDialog({ open, schoolClass, nextLevel, onClose }: Props) {
  const t = useTranslations("school.classes.form");
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{schoolClass ? t("editTitle") : t("addTitle")}</DialogTitle>
          {!schoolClass && <DialogDescription>{t("addDescription")}</DialogDescription>}
        </DialogHeader>
        {open && (
          <ClassForm key={schoolClass?.id ?? "new"} schoolClass={schoolClass} nextLevel={nextLevel} onDone={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

const FIELDS: FieldPath<ClassFormInput>[] = ["nameEn", "nameBn", "numericLevel"];

function ClassForm({
  schoolClass,
  nextLevel,
  onDone,
}: {
  schoolClass: SchoolClass | null;
  nextLevel: number;
  onDone: () => void;
}) {
  const t = useTranslations("school.classes.form");
  const tCommon = useTranslations("common");
  const describeError = useErrorMessage();
  const create = useCreateClass();
  const update = useUpdateClass();
  const [formError, setFormError] = useState<string | null>(null);
  const saving = create.isPending || update.isPending;
  const tTracks = useTranslations("school.tracks");
  const { hasBoth, main } = useInstitutionTracks();
  const language = useSchoolLanguage();
  // school or college (an institution with both); a new class from level 11 up is likely college
  const [track, setTrack] = useState<AcademicTrack>(
    schoolClass?.track ?? (hasBoth && nextLevel >= 11 ? "COLLEGE" : main),
  );

  const form = useForm<ClassFormInput, unknown, ClassFormValues>({
    resolver: zodResolver(classFormSchema(language)),
    defaultValues: {
      // the saved name and its other-language copy, each in the box of its language
      ...toEnBn(schoolClass?.name, schoolClass?.nameAlt),
      numericLevel: String(schoolClass?.numericLevel ?? nextLevel),
    },
  });

  const onSubmit = form.handleSubmit(async ({ nameEn, nameBn, numericLevel }) => {
    setFormError(null);
    // the name in the school's language is the class's name; the other one its ID-card copy
    const names = fromEnBn(language, nameEn, nameBn);
    try {
      if (schoolClass) {
        await update.mutateAsync({
          classId: schoolClass.id,
          body: { ...names, numericLevel, ...(hasBoth && track !== schoolClass.track ? { track } : {}) },
        });
        toast.success(t("updated", { name: names.name }));
      } else {
        await create.mutateAsync({ ...names, numericLevel, ...(hasBoth ? { track } : {}) });
        toast.success(t("created", { name: names.name }));
      }
      onDone();
    } catch (error) {
      setFormError(applyServerErrors(error, form.setError, FIELDS, describeError));
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={formError} />

        {/* the school's language first and required: the name every page shows */}
        <NameFields
          control={form.control}
          labels={{ nameEn: t("nameEn"), nameBn: t("nameBn") }}
          placeholders={{ nameEn: t("nameEnPlaceholder"), nameBn: t("nameBnPlaceholder") }}
          autoFocus
        />

        <FormField
          control={form.control}
          name="numericLevel"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>{t("level")}</FormLabel>
              <FormControl>
                {/* a full keyboard: a phone number pad has no minus sign */}
                <Input inputMode="text" className="w-24" {...field} />
              </FormControl>
              <FormDescription>{t("levelHint")}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {hasBoth && (
          <div className="space-y-2">
            <p className="text-sm font-medium">{tTracks("classTrack")}</p>
            <TrackSwitch value={track} onChange={setTrack} />
            <p className="text-xs text-muted-foreground">{tTracks("classTrackHint")}</p>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone} disabled={saving}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? t("saving") : t("save")}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
