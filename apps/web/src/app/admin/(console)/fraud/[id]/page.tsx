import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { SeverityBadge, StatusBadge } from "@/components/admin/fraud/badges";
import { CaseMenu } from "@/components/admin/fraud/case-menu";
import { CaseToolbar } from "@/components/admin/fraud/case-toolbar";
import { NoteForm } from "@/components/admin/fraud/note-form";
import { CLASSIFICATION_LABEL, caseCode, getRelatedCases, getStaff, SEVERITY_LABEL, STATUS_LABEL, type FraudClassification, type FraudSeverity, type FraudStatus } from "@/lib/admin/fraud";
import { AlertIcon } from "@/components/admin/icons";
import { dueLabel, formatClock, formatDate, formatDateTime, formatDayMonth, formatNoteDate } from "@/lib/admin/format";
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
const NOTE_LABEL: Record<string, string> = { observation: "Observation", evidence: "Evidence collected", action: "Action taken", system: "System" };
const RESULT_DETAIL: Record<string, string> = {
  genuine: "Code verified as genuine",
  duplicate: "Code already scanned before",
  recalled: "Batch was recalled",
  expired: "Product past its expiry date",
  not_verified: "Code not verified",
  safe: "Carton checked as safe",
  suspicious: "Carton flagged as suspicious",
};

const card = "rounded-2xl border border-line bg-white";
const cardHead = "flex items-center justify-between gap-3 border-b border-line px-5 py-4";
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
    <section className="rounded-2xl border border-dashed border-line-strong bg-white">
      <div className={cardHead}>
        <h2 className={heading}>{title}</h2>
        <span className="shrink-0 rounded-full bg-pill px-2.5 py-1 text-xs font-medium text-muted">Not connected yet</span>
      </div>
      <p className="px-5 py-5 text-sm leading-relaxed text-body">{note}</p>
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

        <section className={card} aria-labelledby="case-info">
          <div className={cardHead}>
            <h2 id="case-info" className={heading}>
              Case Information
            </h2>
            {resolved ? null : <CaseMenu caseId={row.id} caseNo={row.case_no} severity={row.severity as FraudSeverity} analystId={row.analyst_id} staff={staff} />}
          </div>
          <div className="flex gap-6 p-5">
            {/* DEFERRED(D38): the product photo. Products have no photo on file yet. */}
            <div className="hidden size-28 shrink-0 place-items-center rounded-xl border border-dashed border-line-strong bg-pill px-2 text-center text-xs text-muted sm:grid">No product photo yet</div>
            <dl className="grid flex-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
              <Item label="Manufacturer">{row.manufacturer_name}</Item>
              <Item label="Batch number">{row.batch_number}</Item>
              <Item label="Date reported">{formatDateTime(row.opened_at)}</Item>
              <Item label="Source of report">{reportList.length > 0 ? "Consumer report" : "Scan activity"}</Item>
              <Item label="Assigned analyst">{analyst ?? <span className="font-normal text-muted">Unassigned</span>}</Item>
              <Item label="Severity">{SEVERITY_LABEL[row.severity as FraudSeverity]}</Item>
              <Item label="Current status">{STATUS_LABEL[row.status as FraudStatus]}</Item>
              <Item label="Case ID">
                <span className="font-mono">{code}</span>
              </Item>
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

        <div className="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
          <div className="space-y-6">
            <section className={card} aria-labelledby="timeline">
              <div className={cardHead}>
                <h2 id="timeline" className={heading}>
                  Scan Timeline
                </h2>
                <span className="text-sm text-muted">
                  {events.length.toLocaleString("en-NG")} {events.length === 1 ? "scan" : "scans"}
                </span>
              </div>
              <div className="p-5">
                {flagged >= 2 ? (
                  <div role="status" className="flex gap-3 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3.5 text-warn">
                    <AlertIcon className="mt-0.5 size-5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">Unusual pattern</p>
                      <p className="mt-0.5 text-sm text-ink">
                        {flagged} of {events.length} scans of this batch came back as duplicate or suspicious.
                      </p>
                    </div>
                  </div>
                ) : null}
                {events.length === 0 ? (
                  <p className="text-sm text-muted">No scans recorded for this batch yet.</p>
                ) : (
                  <>
                    <ul className={`divide-y divide-row-line ${flagged >= 2 ? "mt-3" : ""}`}>
                      {shown.map((e, i) => (
                        <li key={`${e.happened_at}-${i}`} className="grid grid-cols-[64px_1fr_auto] items-center gap-3 py-3.5 text-sm">
                          <span className="font-mono text-[13px] leading-snug text-ink">
                            {formatDayMonth(e.happened_at)}
                            <span className="block text-muted">{formatClock(e.happened_at)}</span>
                          </span>
                          <span className="min-w-0">
                            <span className="block text-ink">{e.source === "retailer" ? "Retailer carton scan" : "Consumer scan"}</span>
                            <span className="block text-[13px] text-muted">{RESULT_DETAIL[e.result] ?? ""}</span>
                          </span>
                          <span className={`rounded-md px-2.5 py-1 text-xs font-medium ${RESULT_STYLE[e.result] ?? "bg-pill text-body"}`}>{RESULT_LABEL[e.result] ?? e.result}</span>
                        </li>
                      ))}
                    </ul>
                    {events.length > shown.length ? (
                      <p className="mt-2 text-xs text-muted">
                        Showing the latest {shown.length} of {events.length}.
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            </section>

            <section className={card} aria-labelledby="notes">
              <div className={cardHead}>
                <h2 id="notes" className={heading}>
                  Investigation Notes
                </h2>
                <span className="text-sm text-muted">
                  {noteList.length} {noteList.length === 1 ? "note" : "notes"}
                </span>
              </div>
              <div className="p-5">
                {noteList.length > 0 ? (
                  <ol className="relative space-y-5 before:absolute before:bottom-2 before:left-[4px] before:top-2 before:w-px before:bg-line">
                    {noteList.map((n) => (
                      <li key={n.id} className="relative pl-7">
                        <span aria-hidden="true" className={`absolute left-0 top-1.5 size-[9px] rounded-full ${n.kind === "action" ? "bg-[#d99a1c]" : "bg-line-strong"}`} />
                        <p className="text-[13px] text-muted">
                          {formatNoteDate(n.created_at)} · {n.author_id ? (names.get(n.author_id) ?? "Staff") : "SKANPROOV"} · {NOTE_LABEL[n.kind] ?? n.kind}
                        </p>
                        <p className="mt-0.5 text-sm text-ink">{n.body}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-muted">No notes yet.</p>
                )}
                {resolved ? null : <NoteForm caseId={row.id} />}
              </div>
            </section>
          </div>

          <div className="space-y-6">
            {/* DEFERRED(D02): the map needs scan locations. */}
            <NotConnected title="Map View" note="Scans by location. Waits for a place lookup for scan locations (D02)." />

            <section className={card} aria-labelledby="reports">
              <div className={cardHead}>
                <h2 id="reports" className={heading}>
                  Related Reports
                </h2>
              </div>
              <div className="space-y-6 p-5">
                {/* DEFERRED(D30, D33): evidence photos. There is no evidence storage yet. */}
                <div>
                  <h3 className="text-sm font-semibold text-ink">Evidence submitted</h3>
                  <p className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-body">
                    <span>Photos from retailers and consumers</span>
                    <span className="rounded-full bg-pill px-2.5 py-1 text-xs font-medium text-muted">Not connected yet</span>
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-ink">Consumer complaints ({reportList.length})</h3>
                  {reportList.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">No reports linked to this case.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-row-line">
                      {reportList.map((r) => (
                        <li key={r.id} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                          <span className="min-w-0">
                            <span className="block text-ink">{r.details ? `“${r.details}”` : (KIND_LABEL[r.kind] ?? r.kind)}</span>
                            {r.place ? <span className="block text-[13px] text-muted">Seen at {r.place}</span> : null}
                          </span>
                          <span className="shrink-0 text-[13px] text-muted">{formatDayMonth(r.created_at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-ink">Other cases, same product or batch</h3>
                  {related.length === 0 ? (
                    <p className="mt-2 text-sm text-muted">No other cases on this product or batch.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-row-line">
                      {related.map((c) => (
                        <li key={c.id}>
                          <Link href={`${site.admin.fraud}/${c.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-pill">
                            <span className="min-w-0 text-sm text-ink">
                              <span className="font-mono">{caseCode(c.caseNo)}</span> · {c.batchNumber === row.batch_number ? `Same batch ${c.batchNumber}` : "Same product"}
                            </span>
                            <StatusBadge status={c.status} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
