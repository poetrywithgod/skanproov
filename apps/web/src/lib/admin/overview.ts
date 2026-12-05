import { createClient } from "@/lib/supabase/server";

export type OverviewTotals = { manufacturers: number; retailers: number; verifiedScans: number };
export type ActivityEntry = { at: string; actor: string; text: string; link: string };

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
  return ((data ?? []) as { happened_at: string; actor: string; text: string; link: string }[]).map((r) => ({
    at: r.happened_at,
    actor: r.actor,
    text: r.text,
    link: r.link,
  }));
}
