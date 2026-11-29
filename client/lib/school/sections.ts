"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/api/httpClient";
import type { ApiResponse } from "@/lib/api/types";
import type { AcademicTrack } from "@/lib/school/academicYears";

/** A section's settings for one academic year (all optional until set). */
export type SectionYearConfig = {
  id: string;
  academicYearId: string;
  capacity: number | null;
  startTime: string | null; // "08:00"
  endTime: string | null;
  periodTemplate: { id: string; nameEn: string | null; nameBn: string | null } | null;
  classTeacherMembershipId: string | null;
  classTeacherMembership: {
    id: string;
    user: { id: string; fullname: string; phone: string | null };
    // the teacher's names in this school
    teacherProfile: { id: string; nameEn: string; nameBn: string } | null;
  } | null;
};

export type Section = {
  id: string;
  name: string;
  // the name in the other language ("ক" for "A"), for ID cards in that language
  nameAlt: string | null;
  // the class's automatic section: its name is never shown
  isDefault: boolean;
  class: { id: string; name: string; numericLevel: number };
  // for the listed year; null when the school has no current year
  yearInfo: { config: SectionYearConfig | null; activeStudents: number; isOverCapacity: boolean } | null;
};

export type SectionList = {
  academicYear: { id: string; name: string } | null;
  // the current year of each track; each section's year info is from its own track's year
  currentYears?: { id: string; name: string; track: AcademicTrack }[];
  items: Section[];
};

export type CreateSectionsResult = {
  created: Section[];
  skipped: { classId: string; className: string; name: string }[];
  replacedDefaultSections: number;
};

// missing = leave as it is, null = clear
export type SectionYearConfigBody = {
  academicYearId: string;
  classTeacherMembershipId?: string | null;
  capacity?: number | null;
  startTime?: string | null;
  endTime?: string | null;
  periodTemplateId?: string | null;
};

export const sectionsApi = {
  // by class level, then name; year data for the current year
  list: async () => (await httpClient.get<ApiResponse<SectionList>>("/section")).data.data,

  // every class gets every name; existing pairs are skipped
  // namesAlt: each name in the other language, in the same order (optional)
  create: async (body: { classIds: string[]; names: string[]; namesAlt?: string[] }) =>
    (await httpClient.post<ApiResponse<CreateSectionsResult>>("/section/create", body)).data.data,

  // nameAlt: "" or null clears it; left out leaves it
  rename: async ({ sectionId, name, nameAlt }: { sectionId: string; name: string; nameAlt?: string | null }) =>
    (await httpClient.patch<ApiResponse<Section>>(`/section/${sectionId}`, { name, ...(nameAlt !== undefined ? { nameAlt } : {}) })).data.data,

  // with what was done in it; its students stay, unplaced (super admin)
  remove: async ({ sectionId, reason }: { sectionId: string; reason?: string }) => {
    await httpClient.delete(`/section/${sectionId}`, { params: { reason } });
  },

  setYearConfig: async ({ sectionId, body }: { sectionId: string; body: SectionYearConfigBody }) =>
    (
      await httpClient.put<ApiResponse<{ warnings: string[] }>>(`/section/${sectionId}/year-config`, body)
    ).data.data,
};

const sectionsKey = ["school", "sections"] as const;

export const useSections = () => useQuery({ queryKey: sectionsKey, queryFn: sectionsApi.list });

const useSectionMutation = <TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sectionsKey });
      // the classes page lists each class's sections
      queryClient.invalidateQueries({ queryKey: ["school", "classes"] });
    },
  });
};

export const useCreateSections = () => useSectionMutation(sectionsApi.create);
export const useRenameSection = () => useSectionMutation(sectionsApi.rename);
export const useDeleteSection = () => useSectionMutation(sectionsApi.remove);
export const useSetSectionYearConfig = () => useSectionMutation(sectionsApi.setYearConfig);
