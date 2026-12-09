import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { SeverityBadge, StatusBadge } from "@/components/admin/fraud/badges";
import { CaseMenu } from "@/components/admin/fraud/case-menu";
import { CaseToolbar } from "@/components/admin/fraud/case-toolbar";
import { NoteForm } from "@/components/admin/fraud/note-form";
import { CLASSIFICATION_LABEL, caseCode, getRelatedCases, getStaff, SEVERITY_LABEL, type FraudClassification, type FraudSeverity, type FraudStatus } from "@/lib/admin/fraud";
import { dueLabel, formatDate, formatDateTime } from "@/lib/admin/format";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Fraud Case", robots: { index: false, follow: false } };

const RESULT_LABEL: Record<string, string> = {
  genuine: "Genuine",
  duplicate: "Duplicate code",
  recalled: "Recalled",
  expired: "Expired",
  not_verified: "Not verified",
  safe: "Safe",
  suspicious: "Suspicious",
};
const RESULT_STYLE: Record<string, string> = {
  genuine: "bg-retail-soft text-retail-dark",
  safe: "bg-retail-soft text-retail-dark",
  duplicate: "bg-danger-soft text-danger",
  suspicious: "bg-danger-soft text-danger",
  not_verified: "bg-warn-soft text-warn",
  recalled: "bg-pill text-body",
  expired: "bg-pill text-body",
};

const KIND_LABEL: Record<string, string> = { suspected_fake: "Suspected fake", tampered_seal: "Tampered seal" };
const NOTE_LABEL: Record<string, string> = { observation: "Observation", evidence: "Evidence", action: "Action", system: "System" };

const card = "rounded-2xl border border-line bg-white p-5";
const heading = "text-base font-semibold tracking-normal text-ink";

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-medium text-ink">{children}</dd>
    </div>
  );
}

function NotConnected({ title, note }: { title: string; note: string }) {
  return (
    <section className="rounded-2xl border border-dashed border-line-strong bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className={heading}>{title}</h2>
        <span className="shrink-0 rounded-full bg-pill px-2.5 py-1 text-xs font-medium text-muted">Not connected yet</span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-body">{note}</p>
    </section>
  );
}

export default async function FraudCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("fraud_cases")
    .select("id, case_no, product_name, manufacturer_name, batch_number, severity, status, analyst_id, opened_at, due_at, classification, closing_summary, escalated_at")
    .eq("id", id)
    .maybeSingle();
  if (!row) notFound();

  const [staff, timeline, notes, reports, related] = await Promise.all([
    getStaff(),
    supabase.rpc("fraud_case_timeline", { p_case: id, p_limit: 100 }),
    supabase.from("fraud_case_notes").select("id, author_id, kind, body, created_at").eq("case_id", id).order("created_at", { ascending: false }),
    supabase.from("product_reports").select("id, kind, place, details, created_at").eq("fraud_case_id", id).order("created_at", { ascending: false }),
    getRelatedCases(id, 5),
  ]);
  const names = new Map(staff.map((s) => [s.id, s.name]));
  const analyst = row.analyst_id ? (names.get(row.analyst_id) ?? "Unknown") : null;
  const resolved = row.status === "resolved";
  const classification = row.classification as FraudClassification | null;
  const events = (timeline.data ?? []) as { happened_at: string; source: string; result: string }[];
  const reportList = reports.data ?? [];
  const noteList = notes.data ?? [];
  const flagged = events.filter((e) => e.result === "duplicate" || e.result === "suspicious").length;
  const shown = events.slice(0, 12);
  const code = caseCode(row.case_no);

  return (
    <>
      <AdminTopBar title="Fraud" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href={site.admin.fraud} className="hover:underline">
            Fraud Cases
          </Link>
          <span aria-hidden="true"> › </span>
          <span className="text-body">{code}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              {code} · {row.product_name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <SeverityBadge severity={row.severity as FraudSeverity} />
              <StatusBadge status={row.status as FraudStatus} />
              <span className="text-sm text-muted">Batch {row.batch_number}</span>
            </div>
          </div>
          {resolved ? null : (
            <CaseToolbar
              caseId={row.id}
              caseCode={code}
              status={row.status as FraudStatus}
              classification={classification}
              manufacturerName={row.manufacturer_name}
              escalatedAt={row.escalated_at}
              scanCount={events.length}
              reportCount={reportList.length}
            />
          )}
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="space-y-6">
            <section className={card} aria-labelledby="case-info">
              <div className="flex items-center justify-between gap-3">
                <h2 id="case-info" className={heading}>
                  Case Information
                </h2>
                {resolved ? null : <CaseMenu caseId={row.id} caseNo={row.case_no} severity={row.severity as FraudSeverity} analystId={row.analyst_id} staff={staff} />}
              </div>
              <div className="mt-4 flex gap-5">
                {/* DEFERRED(D38): the product photo. Products have no photo on file yet. */}
                <div className="hidden size-28 shrink-0 place-items-center rounded-xl border border-dashed border-line-strong bg-pill px-2 text-center text-xs text-muted sm:grid">No product photo yet</div>
                <dl className="grid flex-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Item label="Manufacturer">{row.manufacturer_name}</Item>
                  <Item label="Batch number">{row.batch_number}</Item>
                  <Item label="Date reported">{formatDateTime(row.opened_at)}</Item>
                  <Item label="Source of report">{reportList.length > 0 ? "Consumer report" : "Scan activity"}</Item>
                  <Item label="Assigned analyst">{analyst ?? <span className="font-normal text-muted">Unassigned</span>}</Item>
                  <Item label="Severity">{SEVERITY_LABEL[row.severity as FraudSeverity]}</Item>
                  <Item label="Current status">
                    <StatusBadge status={row.status as FraudStatus} />
                  </Item>
                  <Item label="Case ID">{code}</Item>
                  <Item label="Response">{resolved ? "Resolved" : dueLabel(row.due_at)}</Item>
                  <Item label="Classification">{classification ? CLASSIFICATION_LABEL[classification] : <span className="font-normal text-muted">Not classified</span>}</Item>
                  {row.closing_summary ? (
                    <div className="sm:col-span-2">
                      <Item label="Closing summary">{row.closing_summary}</Item>
                    </div>
                  ) : null}
                </dl>
              </div>
            </section>

            <section className={card} aria-labelledby="timeline">
              <div className="flex items-center justify-between gap-3">
                <h2 id="timeline" className={heading}>
                  Scan Timeline
                </h2>
                <span className="text-sm text-muted">{events.length.toLocaleString("en-NG")} {events.length === 1 ? "scan" : "scans"}</span>
              </div>
              {flagged >= 2 ? (
                <p role="status" className="mt-3 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
                  <strong className="font-semibold">Unusual pattern.</strong> {flagged} scans of this batch came back as duplicate or suspicious.
                </p>
              ) : null}
              {events.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No scans recorded for this batch yet.</p>
              ) : (
                <>
                  <ul className="mt-3 divide-y divide-row-line">
                    {shown.map((e, i) => (
                      <li key={`${e.happened_at}-${i}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                        <span>
                          <span className="block font-medium text-ink">{e.source === "retailer" ? "Retailer carton scan" : "Consumer scan"}</span>
                          <span className="block text-[13px] text-muted">{formatDateTime(e.happened_at)}</span>
                        </span>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${RESULT_STYLE[e.result] ?? "bg-pill text-body"}`}>{RESULT_LABEL[e.result] ?? e.result}</span>
                      </li>
                    ))}
                  </ul>
                  {events.length > shown.length ? <p className="mt-2 text-xs text-muted">Showing the latest {shown.length} of {events.length}.</p> : null}
                </>
              )}
            </section>

            {/* DEFERRED(D02): the map needs scan locations. */}
            <NotConnected title="Map View" note="Where the scans happened. Waits for a place lookup for scan locations (D02)." />
          </div>

          <div className="space-y-6">
            <section className={card} aria-labelledby="reports">
              <h2 id="reports" className={heading}>
                Related Reports
              </h2>
              {/* DEFERRED(D30, D33): evidence photos. There is no evidence storage yet. */}
              <p className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-body">
                <span>Evidence submitted</span>
                <span className="rounded-full bg-pill px-2.5 py-1 text-xs font-medium text-muted">Not connected yet</span>
              </p>
              <h3 className="mt-5 text-sm font-semibold text-ink">Consumer complaints</h3>
              {reportList.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No reports linked to this case.</p>
              ) : (
                <ul className="mt-2 divide-y divide-row-line">
                  {reportList.map((r) => (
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

            <section className={card} aria-labelledby="other-cases">
              <h2 id="other-cases" className={heading}>
                Other Cases, Same Product or Batch
              </h2>
              {related.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No other cases on this product or batch.</p>
              ) : (
                <ul className="mt-2 divide-y divide-row-line">
                  {related.map((c) => (
                    <li key={c.id}>
                      <Link href={`${site.admin.fraud}/${c.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-pill sm:px-2">
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-ink">
                            {caseCode(c.caseNo)} · {c.productName}
                          </span>
                          <span className="block text-[13px] text-muted">
                            Batch {c.batchNumber} · {formatDate(c.openedAt)}
                          </span>
                        </span>
                        <StatusBadge status={c.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={card} aria-labelledby="notes">
              <div className="flex items-center justify-between gap-3">
                <h2 id="notes" className={heading}>
                  Investigation Notes
                </h2>
                <span className="text-sm text-muted">{noteList.length} {noteList.length === 1 ? "note" : "notes"}</span>
              </div>
              {noteList.length > 0 ? (
                <ol className="mt-4 space-y-4 border-l border-line pl-5">
                  {noteList.map((n) => (
                    <li key={n.id} className="relative">
                      <span aria-hidden="true" className="absolute -left-[26px] top-1.5 size-2.5 rounded-full bg-retail" />
                      <p className="text-[13px] text-muted">
                        {formatDateTime(n.created_at)} · {n.author_id ? (names.get(n.author_id) ?? "Staff") : "SKANPROOV"} · {NOTE_LABEL[n.kind] ?? n.kind}
                      </p>
                      <p className="mt-0.5 text-sm text-ink">{n.body}</p>
                    </li>
                  ))}
                </ol>
              ) : null}
              {resolved ? null : <NoteForm caseId={row.id} />}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
