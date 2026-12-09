import { createClient } from "@/lib/supabase/server";

export type OverviewTotals = { manufacturers: number; retailers: number; verifiedScans: number };
export type ActivityKind = "fraud" | "application" | "registration";
export type ActivityEntry = { at: string; kind: ActivityKind; title: string; detail: string; link: string };
export type MonthlyScans = { month: number; authentic: number; flagged: number; other: number };

export async function getOverviewTotals(): Promise<OverviewTotals> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview_totals");
  if (error) console.error("Could not load the overview totals", error.message);
  const d = (data ?? {}) as Record<string, number | undefined>;
  return { manufacturers: Number(d.manufacturers ?? 0), retailers: Number(d.retailers ?? 0), verifiedScans: Number(d.verified_scans ?? 0) };
}

export async function getRecentActivity(limit = 8): Promise<ActivityEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_recent_activity", { p_limit: limit });
  if (error) console.error("Could not load recent activity", error.message);
  return ((data ?? []) as { happened_at: string; kind: ActivityKind; title: string; detail: string; link: string }[]).map((r) => ({
    at: r.happened_at,
    kind: r.kind,
    title: r.title,
    detail: r.detail,
    link: r.link,
  }));
}

/** Twelve months of scans for one year. Null when the numbers could not be loaded. */
export async function getMonthlyScans(year: number): Promise<MonthlyScans[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_monthly_scans", { p_year: year });
  if (error) {
    console.error("Could not load the monthly scans", error.message);
    return null;
  }
  return ((data ?? []) as { month: number; authentic: number | string; flagged: number | string; other: number | string }[]).map((r) => ({
    month: Number(r.month),
    authentic: Number(r.authentic),
    flagged: Number(r.flagged),
    other: Number(r.other),
  }));
}
