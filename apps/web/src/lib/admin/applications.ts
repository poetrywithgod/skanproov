import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  APP_PAGE_SIZE,
  type ApplicationDetail,
  type ApplicationKind,
  type ApplicationRow,
  type ApplicationStatus,
  type ApplicationSummary,
  type ApplicationTab,
} from "./applications-shared";

export * from "./applications-shared";

export const getApplicationSummary = cache(async (): Promise<ApplicationSummary> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_application_summary");
  if (error) console.error("Could not load the application summary", error.message);
  const d = (data ?? {}) as Record<string, number | undefined>;
  const n = (key: string) => Number(d[key] ?? 0);
  return {
    pending: n("pending"),
    overdue: n("overdue"),
    awaiting: n("awaiting"),
    open: n("open"),
    approved: n("approved"),
    approvedThisMonth: n("approved_this_month"),
    rejected: n("rejected"),
    rejectedThisMonth: n("rejected_this_month"),
    total: n("total"),
    totalThisMonth: n("total_this_month"),
  };
});

export type ApplicationQuery = { tab: ApplicationTab; search: string; kind: string; reviewer: string; page: number; pageSize?: number };

export async function getApplications(query: ApplicationQuery): Promise<{ rows: ApplicationRow[]; total: number }> {
  const supabase = await createClient();
  const size = query.pageSize ?? APP_PAGE_SIZE;
  const { data, error } = await supabase.rpc("admin_list_applications", {
    p_tab: query.tab,
    p_search: query.search || null,
    p_kind: query.kind || null,
    p_reviewer: query.reviewer || null,
    p_limit: size,
    p_offset: (query.page - 1) * size,
  });
  if (error) console.error("Could not load the applications", error.message);
  const list = (data ?? []) as {
    kind: ApplicationKind;
    id: string;
    app_no: number;
    name: string;
    status: ApplicationStatus;
    submitted_at: string;
    reviewer_id: string | null;
    reviewer_name: string | null;
    total: number | string;
  }[];
  return {
    total: Number(list[0]?.total ?? 0),
    rows: list.map((r) => ({
      kind: r.kind,
      id: r.id,
      appNo: Number(r.app_no),
      name: r.name,
      status: r.status,
      submittedAt: r.submitted_at,
      reviewerId: r.reviewer_id,
      reviewerName: r.reviewer_name,
    })),
  };
}

export async function getApplicationDetail(kind: ApplicationKind, id: string): Promise<ApplicationDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_application_detail", { p_kind: kind, p_id: id });
  if (error || !data) return null;
  const d = data as {
    kind: ApplicationKind;
    id: string;
    app_no: number;
    name: string;
    status: ApplicationStatus;
    submitted_at: string;
    reviewer_id: string | null;
    review_note: string | null;
    info_request: string | null;
    business: { type: string; address: string; contact: string | null; email: string | null; phone: string | null };
    registration: { rc_number?: string | null; regulatory_number?: string | null; tin?: string | null; year_incorporated?: number | null };
    documents: { kind: string; file_name: string; size_bytes: number; path: string; uploaded_at: string }[];
    history: { at: string; event: string; body: string | null; actor: string | null }[];
  };
  return {
    kind: d.kind,
    id: d.id,
    appNo: Number(d.app_no),
    name: d.name,
    status: d.status,
    submittedAt: d.submitted_at,
    reviewerId: d.reviewer_id,
    reviewNote: d.review_note,
    infoRequest: d.info_request,
    business: d.business,
    registration: {
      rcNumber: d.registration.rc_number ?? null,
      regulatoryNumber: d.registration.regulatory_number ?? null,
      tin: d.registration.tin ?? null,
      yearIncorporated: d.registration.year_incorporated ?? null,
    },
    documents: d.documents.map((x) => ({ kind: x.kind, fileName: x.file_name, sizeBytes: x.size_bytes, path: x.path, uploadedAt: x.uploaded_at })),
    history: d.history,
  };
}
