import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { AppStatusBadge, KindBadge } from "@/components/admin/applications/badges";
import { ReviewerSelect } from "@/components/admin/applications/reviewer-select";
import { ApplicationToolbar } from "@/components/admin/applications/toolbar";
import { formatDate, formatDateTime } from "@/lib/admin/format";
import { getStaff } from "@/lib/admin/fraud";
import { applicationCode, DOCUMENT_LABEL, daysWaiting, EVENT_LABEL, getApplicationDetail, TARGET_DAYS } from "@/lib/admin/applications";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Application", robots: { index: false, follow: false } };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-[15px] font-medium text-ink">{children ?? <span className="font-normal text-muted">Not given</span>}</dd>
    </div>
  );
}

function size(bytes: number): string {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

export default async function ApplicationPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if ((kind !== "manufacturer" && kind !== "retailer") || !/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [app, staff] = await Promise.all([getApplicationDetail(kind, id), getStaff()]);
  if (!app) notFound();

  const open = app.status === "pending" || app.status === "awaiting_information";
  const days = daysWaiting(app.submittedAt);
  const code = applicationCode(app.appNo);
  const fill = Math.min(100, Math.round((days / TARGET_DAYS) * 100));

  return (
    <>
      <AdminTopBar title="Applications" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href={site.admin.applications} className="hover:underline">
            Applications
          </Link>
          <span aria-hidden="true"> › </span>
          <span className="text-body">{code}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{app.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <KindBadge kind={app.kind} />
              <AppStatusBadge status={app.status} />
              {open ? <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${days > TARGET_DAYS ? "bg-danger-soft text-danger" : "bg-pill text-body"}`}>{days === 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"}`}</span> : null}
            </div>
          </div>
          <ApplicationToolbar kind={app.kind} id={app.id} code={code} name={app.name} status={app.status} />
        </div>

        {app.status === "awaiting_information" && app.infoRequest ? (
          <div className="rounded-2xl border border-line bg-blue-50 p-4 text-sm text-blue-900">
            <p className="font-medium">Waiting for the applicant</p>
            <p className="mt-0.5 whitespace-pre-line">{app.infoRequest}</p>
          </div>
        ) : null}
        {app.status === "rejected" && app.reviewNote ? (
          <div className="rounded-2xl border border-line bg-danger-soft p-4 text-sm text-danger">
            <p className="font-medium">Rejected</p>
            <p className="mt-0.5 whitespace-pre-line">{app.reviewNote}</p>
          </div>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <section className="rounded-2xl border border-line bg-white">
              <h2 className="border-b border-line px-5 py-4 text-base font-semibold tracking-normal text-ink">Business information</h2>
              <dl className="grid gap-5 p-5 sm:grid-cols-2">
                <Row label="Business name">{app.name}</Row>
                <Row label="Business type">{app.business.type}</Row>
                <Row label="Address">{app.business.address}</Row>
                <Row label="Contact person">{app.business.contact}</Row>
                <Row label="Email">{app.business.email}</Row>
                <Row label="Phone number">{app.business.phone}</Row>
              </dl>
            </section>

            <section className="rounded-2xl border border-line bg-white">
              <h2 className="border-b border-line px-5 py-4 text-base font-semibold tracking-normal text-ink">Registration details</h2>
              <dl className="grid gap-5 p-5 sm:grid-cols-2">
                <Row label="RC number">{app.registration.rcNumber}</Row>
                {app.kind === "manufacturer" ? (
                  <>
                    <Row label="Regulatory registration number">{app.registration.regulatoryNumber}</Row>
                    <Row label="Tax identification number">{app.registration.tin}</Row>
                    <Row label="Year incorporated">{app.registration.yearIncorporated}</Row>
                  </>
                ) : null}
              </dl>
            </section>

            <section className="rounded-2xl border border-line bg-white">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h2 className="text-base font-semibold tracking-normal text-ink">Documents</h2>
                <span className="text-sm text-muted">{app.documents.length} uploaded</span>
              </div>
              {app.documents.length === 0 ? (
                <p className="px-5 py-8 text-sm text-muted">{app.kind === "retailer" ? "Retailers do not upload documents yet." : "No documents were uploaded."}</p>
              ) : (
                <ul className="divide-y divide-row-line">
                  {app.documents.map((doc) => {
                    const q = new URLSearchParams({ path: doc.path });
                    return (
                      <li key={doc.path} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-ink">{DOCUMENT_LABEL[doc.kind] ?? doc.kind}</p>
                          <p className="truncate text-[13px] text-muted">
                            {doc.fileName} · {size(doc.sizeBytes)} · {formatDate(doc.uploadedAt)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <a href={`${site.admin.applications}/document?${q}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-lg border border-line px-3.5 text-sm font-medium text-retail-dark hover:bg-pill">
                            Preview
                          </a>
                          <a href={`${site.admin.applications}/document?${q}&download=1`} className="inline-flex h-9 items-center rounded-lg border border-line px-3.5 text-sm font-medium text-retail-dark hover:bg-pill">
                            Download
                          </a>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="space-y-6">
            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="text-base font-semibold tracking-normal text-ink">Review status</h2>
              <div className="mt-4 flex items-baseline justify-between text-sm">
                <span className="text-muted">Days waiting</span>
                <span className={`font-semibold ${open && days > TARGET_DAYS ? "text-danger" : "text-ink"}`}>
                  {open ? days : "-"} <span className="font-normal text-muted">/ {TARGET_DAYS} target</span>
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true">
                <div className={`h-full rounded-full ${open && days > TARGET_DAYS ? "bg-danger" : "bg-retail"}`} style={{ width: `${open ? fill : 0}%` }} />
              </div>
              <p className="mt-2 text-[13px] text-muted">Submitted {formatDate(app.submittedAt)}</p>
              <p className="mt-5 text-sm font-medium text-ink">Assigned reviewer</p>
              <div className="mt-1.5">
                <ReviewerSelect kind={app.kind} id={app.id} current={app.reviewerId} staff={staff} disabled={!open} />
              </div>
            </section>

            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="text-base font-semibold tracking-normal text-ink">Application history</h2>
              <ol className="mt-3 divide-y divide-row-line">
                {app.history.map((h, i) => (
                  <li key={`${h.at}-${i}`} className="py-3">
                    <p className="text-[13px] text-muted">
                      {formatDateTime(h.at)} · {EVENT_LABEL[h.event] ?? h.event}
                      {h.actor ? ` · ${h.actor}` : ""}
                    </p>
                    {h.body ? <p className="mt-0.5 whitespace-pre-line text-sm text-ink">{h.body}</p> : null}
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
