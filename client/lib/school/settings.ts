"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/api/httpClient";
import type { ApiResponse } from "@/lib/api/types";
import { uploadFile } from "@/lib/api/upload";
import { meQueryKey } from "@/lib/auth/hooks";
import type { About, Admission, SocialKey } from "@/lib/site";
import type { AccentColor, SidebarColor } from "@/lib/theme/accents";

// The school's own settings (its super admin only): its logo and favicon, its accent and sidebar
// colours, and its public homepage's sections: the image slider, about, admission and the gallery.

type Appearance = { accentColor: string | null; sidebarColor: string | null };

const appearanceKey = ["school", "settings", "appearance"] as const;

export const useAppearance = () =>
  useQuery({
    queryKey: appearanceKey,
    queryFn: async () => (await httpClient.get<ApiResponse<Appearance>>("/school-settings/appearance")).data.data,
  });

// null for a colour = back to the default
export const useSaveAppearance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { accentColor: AccentColor | null; sidebarColor: SidebarColor | null }) =>
      (await httpClient.patch<ApiResponse<Appearance>>("/school-settings/appearance", body)).data.data,
    onSuccess: (data) => queryClient.setQueryData(appearanceKey, data),
  });
};

// ------------------------------------------------------------- logo and favicon

export type BrandingImage = "logo" | "favicon";
type Branding = { id: string; logo: string | null; favicon: string | null };

// the pictures themselves are read from the signed-in user's school (useSchoolMe), which the
// menu shows too: every change reloads it
const useBrandingMutation = <T,>(request: (body: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: request, onSuccess: () => queryClient.invalidateQueries({ queryKey: meQueryKey }) });
};

// the server resizes it: logo 512 px WebP, favicon 64 px PNG
export const useUploadBranding = () =>
  useBrandingMutation(({ kind, file, onProgress }: { kind: BrandingImage; file: File; onProgress?: (percent: number) => void }) =>
    uploadFile<Branding>(`/school-settings/${kind}`, file, onProgress),
  );

export const useRemoveBranding = () =>
  useBrandingMutation(async (kind: BrandingImage) => (await httpClient.delete<ApiResponse<Branding>>(`/school-settings/${kind}`)).data.data);

// ------------------------------------------------------------- the slider and the gallery

// the homepage's two picture lists, managed the same way
export type PhotoList = "slides" | "gallery";

export type ListPhoto = { id: string; image: string | null; caption: string | null; sortOrder: number };

// up to this many pictures in each (the server's limits too)
export const MAX_PHOTOS: Record<PhotoList, number> = { slides: 6, gallery: 24 };

const photosKey = (list: PhotoList) => ["school", "settings", list] as const;

export const usePhotos = (list: PhotoList) =>
  useQuery({
    queryKey: photosKey(list),
    queryFn: async () => (await httpClient.get<ApiResponse<ListPhoto[]>>(`/school-settings/${list}`)).data.data,
  });

// every change answers with the whole list, in order
const usePhotoMutation = <T,>(list: PhotoList, request: (body: T) => Promise<ListPhoto[]>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: request, onSuccess: (data) => queryClient.setQueryData(photosKey(list), data) });
};

export const useAddPhoto = (list: PhotoList) =>
  usePhotoMutation(list, async ({ file, caption }: { file: File; caption: string }) => {
    const body = new FormData();
    body.append("caption", caption);
    body.append("file", file);
    return (
      await httpClient.post<ApiResponse<ListPhoto[]>>(`/school-settings/${list}`, body, { headers: { "Content-Type": "multipart/form-data" } })
    ).data.data;
  });

export const useUpdatePhoto = (list: PhotoList) =>
  usePhotoMutation(
    list,
    async ({ id, caption }: { id: string; caption: string | null }) =>
      (await httpClient.patch<ApiResponse<ListPhoto[]>>(`/school-settings/${list}/${id}`, { caption })).data.data,
  );

export const useReorderPhotos = (list: PhotoList) =>
  usePhotoMutation(list, async (ids: string[]) => (await httpClient.put<ApiResponse<ListPhoto[]>>(`/school-settings/${list}/order`, { ids })).data.data);

export const useRemovePhoto = (list: PhotoList) =>
  usePhotoMutation(list, async (id: string) => (await httpClient.delete<ApiResponse<ListPhoto[]>>(`/school-settings/${list}/${id}`)).data.data);

// ------------------------------------------------------------- about section

const aboutKey = ["school", "settings", "about"] as const;

export const useAbout = () =>
  useQuery({
    queryKey: aboutKey,
    queryFn: async () => (await httpClient.get<ApiResponse<About>>("/school-settings/about")).data.data,
  });

const useAboutMutation = <T,>(request: (body: T) => Promise<About>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: request, onSuccess: (data) => queryClient.setQueryData(aboutKey, data) });
};

// the words (facts are no longer typed: the homepage counts students and teachers itself)
export const useSaveAbout = () =>
  useAboutMutation(
           async (body: Pick<About, "body" | "facts" | "heroLine" | "tagline" | "footerNote" | "principalMessage" | "principalName" | "principalTitle" | SocialKey>) =>
      (await httpClient.put<ApiResponse<About>>("/school-settings/about", body)).data.data,
  );

// the homepage's "Our facilities": keys from lib/siteFacilities.ts, in the order shown
export const useSaveFacilities = () =>
  useAboutMutation(
    async (facilities: string[]) => (await httpClient.put<ApiResponse<About>>("/school-settings/facilities", { facilities })).data.data,
  );

export const useUploadAboutImage = () =>
  useAboutMutation(async (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return (await httpClient.post<ApiResponse<About>>("/school-settings/about/image", body, { headers: { "Content-Type": "multipart/form-data" } })).data
      .data;
  });

export const useRemoveAboutImage = () =>
  useAboutMutation(async () => (await httpClient.delete<ApiResponse<About>>("/school-settings/about/image")).data.data);

// the homepage's video (one MP4)
export const useUploadHeroVideo = () =>
  useAboutMutation(({ file, onProgress }: { file: File; onProgress?: (percent: number) => void }) =>
    uploadFile<About>("/school-settings/about/hero-video", file, onProgress),
  );

export const useRemoveHeroVideo = () =>
  useAboutMutation(async () => (await httpClient.delete<ApiResponse<About>>("/school-settings/about/hero-video")).data.data);
// the principal's photo (a square, cropped to the face)
export const useUploadPrincipalPhoto = () =>
  useAboutMutation(async (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return (
      await httpClient.post<ApiResponse<About>>("/school-settings/about/principal-photo", body, { headers: { "Content-Type": "multipart/form-data" } })
    ).data.data;
  });

export const useRemovePrincipalPhoto = () =>
  useAboutMutation(async () => (await httpClient.delete<ApiResponse<About>>("/school-settings/about/principal-photo")).data.data);

// ------------------------------------------------------------- admission section

// rows per list (the server's limit too)
export const MAX_ADMISSION_ROWS = 20;

const admissionKey = ["school", "settings", "admission"] as const;

export const useAdmission = () =>
  useQuery({
    queryKey: admissionKey,
    queryFn: async () => (await httpClient.get<ApiResponse<Admission>>("/school-settings/admission")).data.data,
  });

// the whole section at once
export const useSaveAdmission = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: Admission) => (await httpClient.put<ApiResponse<Admission>>("/school-settings/admission", body)).data.data,
    onSuccess: (data) => queryClient.setQueryData(admissionKey, data),
  });
};

// ------------------------------------------------------------- the homepage's teachers

// mirrors GET/PUT /school-settings/site-teachers: the school's working teachers, those on the
// homepage first (siteOrder 0, 1, 2…; null = not shown), then the rest by name
export type SiteTeacherChoice = {
  id: string;
  nameEn: string;
  nameBn: string;
  designation: string | null;
  photo: string | null;
  siteOrder: number | null;
};

// up to this many on the homepage (the server's limit too)
export const MAX_SITE_TEACHERS = 40;

const siteTeachersKey = ["school", "settings", "siteTeachers"] as const;

export const useSiteTeachers = () =>
  useQuery({
    queryKey: siteTeachersKey,
    queryFn: async () => (await httpClient.get<ApiResponse<SiteTeacherChoice[]>>("/school-settings/site-teachers")).data.data,
  });

// the whole pick at once, in its order
export const useSaveSiteTeachers = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (teacherIds: string[]) =>
      (await httpClient.put<ApiResponse<SiteTeacherChoice[]>>("/school-settings/site-teachers", { teacherIds })).data.data,
    onSuccess: (data) => queryClient.setQueryData(siteTeachersKey, data),
  });
};
