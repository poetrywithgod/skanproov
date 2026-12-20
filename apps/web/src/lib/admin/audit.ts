import { createClient } from "@/lib/supabase/server";
import { AUDIT_PAGE_SIZE, isAuditSource, type AuditRow } from "./audit-shared";

export * from "./audit-shared";

export type AuditQuery = {
  source: string;
  q: string;
  period: string;
  page: number;
  pageSize?: number;
};

/** One page of the platform history, newest first, with the same filters the screen shows. */
export async function getAuditLog(query: AuditQuery): Promise<{ rows: AuditRow[]; total: number }> {
  const supabase = await createClient();
  const size = query.pageSize ?? AUDIT_PAGE_SIZE;
  const { data, error } = await supabase.rpc("admin_audit_log", {
    p_source: query.source,
    p_search: query.q || null,
    p_period: query.period || null,
    p_limit: size,
    p_offset: (query.page - 1) * size,
  });
  if (error) console.error("Could not load the audit log", error.message);
  const list = (data ?? []) as {
    id: string;
    source: string;
    event: string;
    body: string;
    actor_name: string;
    subject: string;
    happened_at: string;
    total: number | string;
  }[];
  return {
    rows: list
      .filter((r) => isAuditSource(r.source))
      .map((r) => ({
        id: r.id,
        source: r.source as AuditRow["source"],
        event: r.event,
        body: r.body,
        actorName: r.actor_name,
        subject: r.subject,
        happenedAt: r.happened_at,
      })),
    total: list.length > 0 ? Number(list[0]?.total ?? 0) : 0,
  };
}
