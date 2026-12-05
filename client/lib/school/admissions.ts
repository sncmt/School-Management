"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/api/httpClient";
import type { ApiResponse } from "@/lib/api/types";

// Mirrors server/src/app/modules/admission: the school's public admission form, and who applied
// (read by the school super admin only).

export type ApplicationBody = {
  nameEn: string;
  nameBn?: string;
  // "YYYY-MM-DD"
  dateOfBirth: string;
  gender: string;
  religion?: string;
  // one of the school's classes, or (a school with none set up) the class as typed
  classId?: string;
  className?: string;
  birthRegNo?: string;
  previousSchool?: string;
  fatherName: string;
  motherName: string;
  guardianPhone: string;
  email?: string;
  address: string;
  // hidden from people: only bots fill it in
  website?: string;
};

// no login: the server takes the school from the host
export const useApply = () =>
  useMutation({ mutationFn: async (body: ApplicationBody) => void (await httpClient.post("/admission/apply", body)) });

// ------------------------------------------------------------- who applied

export const APPLICATION_STATUSES = ["NEW", "CONTACTED", "ADMITTED", "REJECTED"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type Application = {
  id: string;
  year: string;
  // null: typed by the applicant, or the class has since been deleted
  classId: string | null;
  className: string;
  nameEn: string;
  nameBn: string | null;
  // ISO; the day is the date of birth
  dateOfBirth: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  religion: "ISLAM" | "HINDUISM" | "CHRISTIANITY" | "BUDDHISM" | "OTHER" | null;
  birthRegNo: string | null;
  previousSchool: string | null;
  fatherName: string;
  motherName: string;
  guardianPhone: string;
  email: string | null;
  address: string;
  status: ApplicationStatus;
  createdAt: string;
};

// counts and years cover the whole year filter, whatever the status, class or search
type ApplicationList = { items: Application[]; counts: Record<ApplicationStatus, number>; years: string[] };
type Meta = { page: number; limit: number; total: number };

export type ApplicationQuery = { status?: ApplicationStatus; classId?: string; year?: string; search?: string; page: number; limit: number };

const list = async (query: ApplicationQuery) => {
  const { data } = await httpClient.get<ApiResponse<ApplicationList> & { meta: Meta }>("/admission/applications", { params: query });
  return { ...data.data, meta: data.meta };
};

const applicationsKey = ["school", "admissions"] as const;

export const useApplications = (query: ApplicationQuery, enabled = true) =>
  useQuery({ queryKey: [...applicationsKey, "list", query], queryFn: () => list(query), placeholderData: keepPreviousData, enabled });

// the menu's number: applications nobody has dealt with, looked up again every few minutes
export const useNewApplicationCount = (enabled: boolean) =>
  useQuery({
    queryKey: [...applicationsKey, "new-count"],
    queryFn: async () => (await list({ page: 1, limit: 1 })).counts.NEW,
    enabled,
    refetchInterval: 5 * 60 * 1000,
  }).data;

export const useSetApplicationStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ApplicationStatus }) =>
      (await httpClient.patch<ApiResponse<Application>>(`/admission/applications/${id}`, { status })).data.data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicationsKey }),
  });
};
