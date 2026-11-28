import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { SeverityBadge, StatusBadge } from "@/components/admin/fraud/badges";
import { DetailActions } from "@/components/admin/fraud/detail-actions";
import { caseCode, getStaff, type FraudSeverity, type FraudStatus } from "@/lib/admin/fraud";
import { dueLabel, formatDate, formatDateTime } from "@/lib/admin/format";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Fraud case", robots: { index: false, follow: false } };

const KIND_LABEL: Record<string, string> = { suspected_fake: "Suspected fake", tampered_seal: "Tampered seal" };

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-medium text-ink">{children}</dd>
    </div>
  );
}

export default async function FraudCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("fraud_cases")
    .select("id, case_no, product_name, manufacturer_name, batch_number, severity, status, analyst_id, opened_at, due_at")
    .eq("id", id)
    .maybeSingle();
  if (!row) notFound();

  const [staff, notes, reports] = await Promise.all([
    getStaff(),
    supabase.from("fraud_case_notes").select("id, author_id, kind, body, created_at").eq("case_id", id).order("created_at", { ascending: false }),
    supabase.from("product_reports").select("id, kind, place, details, created_at").eq("fraud_case_id", id).order("created_at", { ascending: false }),
  ]);
  const names = new Map(staff.map((s) => [s.id, s.name]));
  const analyst = row.analyst_id ? (names.get(row.analyst_id) ?? "Unknown") : null;
  const resolved = row.status === "resolved";

  return (
    <>
      <AdminTopBar title="Fraud" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <Link href={site.admin.fraud} className="text-sm text-body hover:underline">
          ← All fraud cases
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-ink">{caseCode(row.case_no)}</h1>
              <SeverityBadge severity={row.severity as FraudSeverity} />
              <StatusBadge status={row.status as FraudStatus} />
            </div>
            <p className="mt-1 text-[15px] text-body">
              {row.product_name}, batch {row.batch_number}
            </p>
          </div>
          {resolved ? null : <DetailActions caseId={row.id} caseNo={row.case_no} severity={row.severity as FraudSeverity} analystId={row.analyst_id} staff={staff} />}
        </div>

        <dl className="grid gap-5 rounded-2xl border border-line bg-white p-5 sm:grid-cols-2 xl:grid-cols-4">
          <Item label="Manufacturer">{row.manufacturer_name}</Item>
          <Item label="Analyst">{analyst ?? <span className="font-normal text-muted">Unassigned</span>}</Item>
          <Item label="Opened">{formatDate(row.opened_at)}</Item>
          <Item label="Response">{resolved ? "Resolved" : dueLabel(row.due_at)}</Item>
        </dl>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="text-base font-semibold tracking-normal text-ink">Reports on this case</h2>
            {(reports.data ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-muted">No reports linked.</p>
            ) : (
              <ul className="mt-3 divide-y divide-row-line">
                {(reports.data ?? []).map((r) => (
                  <li key={r.id} className="py-3">
                    <p className="text-sm font-medium text-ink">
                      {KIND_LABEL[r.kind] ?? r.kind} <span className="font-normal text-muted">· {formatDate(r.created_at)}</span>
                    </p>
                    {r.place ? <p className="text-[13px] text-muted">Seen at {r.place}</p> : null}
                    {r.details ? <p className="mt-1 text-sm text-body">{r.details}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="text-base font-semibold tracking-normal text-ink">Activity</h2>
            <ul className="mt-3 divide-y divide-row-line">
              {(notes.data ?? []).map((n) => (
                <li key={n.id} className="py-3">
                  <p className="text-sm text-ink">{n.body}</p>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {n.author_id ? (names.get(n.author_id) ?? "Staff") : "SKANPROOV"} · {formatDateTime(n.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* DEFERRED(D30): scan timeline, map, evidence, classification and escalation arrive with the next part of Fraud. */}
        <p className="rounded-2xl border border-dashed border-line-strong bg-white p-5 text-sm text-body">
          <span className="mr-2 rounded-full bg-pill px-2.5 py-1 text-xs font-medium text-muted">Not connected yet</span>
          Scan timeline, map, evidence, classifying the case, escalating to the manufacturer and closing the case come in the next part.
        </p>
      </main>
    </>
  );
}
