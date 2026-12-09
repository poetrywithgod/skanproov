import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, type FraudCaseRow, type RelatedCase, type FraudSeverity, type FraudStatus, type FraudSummary, type FraudTab, type StaffMember } from "./fraud-shared";

export * from "./fraud-shared";

export const getFraudSummary = cache(async (): Promise<FraudSummary> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fraud_case_summary");
  if (error) console.error("Could not load the fraud summary", error.message);
  const d = (data ?? {}) as Record<string, number | undefined>;
  return {
    open: Number(d.open ?? 0),
    overdue: Number(d.overdue ?? 0),
    critical: Number(d.critical ?? 0),
    criticalUnassigned: Number(d.critical_unassigned ?? 0),
    unassigned: Number(d.unassigned ?? 0),
    resolved: Number(d.resolved ?? 0),
    resolvedThisMonth: Number(d.resolved_this_month ?? 0),
    total: Number(d.total ?? 0),
    totalThisMonth: Number(d.total_this_month ?? 0),
  };
});

export type FraudQuery = { tab: FraudTab; search: string; severity: string; status: string; page: number; pageSize?: number };

/** One page of cases, and how many match the filters in all. */
export async function getFraudCases(query: FraudQuery): Promise<{ rows: FraudCaseRow[]; total: number }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_fraud_cases", {
    p_tab: query.tab,
    p_search: query.search || null,
    p_severity: query.severity || null,
    p_status: query.status || null,
    p_limit: query.pageSize ?? PAGE_SIZE,
    p_offset: (query.page - 1) * (query.pageSize ?? PAGE_SIZE),
  });
  if (error) console.error("Could not load the fraud cases", error.message);
  const list = (data ?? []) as {
    id: string;
    case_no: number;
    product_name: string;
    batch_number: string;
    manufacturer_name: string;
    severity: FraudSeverity;
    status: FraudStatus;
    analyst_id: string | null;
    analyst_name: string | null;
    opened_at: string;
    due_at: string | null;
    overdue: boolean;
    scan_count: number | string;
    total: number | string;
  }[];
  return {
    total: Number(list[0]?.total ?? 0),
    rows: list.map((r) => ({
      id: r.id,
      caseNo: Number(r.case_no),
      productName: r.product_name,
      batchNumber: r.batch_number,
      manufacturerName: r.manufacturer_name,
      severity: r.severity,
      status: r.status,
      analystId: r.analyst_id,
      analystName: r.analyst_name,
      openedAt: r.opened_at,
      dueAt: r.due_at,
      overdue: r.overdue,
      scanCount: Number(r.scan_count),
    })),
  };
}

export const getStaff = cache(async (): Promise<StaffMember[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_staff");
  if (error) console.error("Could not load the staff list", error.message);
  return ((data ?? []) as { id: string; full_name: string; open_cases: number | string }[]).map((s) => ({ id: s.id, name: s.full_name, openCases: Number(s.open_cases) }));
});

/** Other cases on the same batch, or on the same product from the same manufacturer. */
export async function getRelatedCases(caseId: string, limit = 5): Promise<RelatedCase[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("fraud_related_cases", { p_case: caseId, p_limit: limit });
  if (error) console.error("Could not load the related cases", error.message);
  return ((data ?? []) as { id: string; case_no: number; product_name: string; batch_number: string; severity: FraudSeverity; status: FraudStatus; opened_at: string }[]).map((r) => ({
    id: r.id,
    caseNo: Number(r.case_no),
    productName: r.product_name,
    batchNumber: r.batch_number,
    severity: r.severity,
    status: r.status,
    openedAt: r.opened_at,
  }));
}
