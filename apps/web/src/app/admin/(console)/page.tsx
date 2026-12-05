import type { Metadata } from "next";
import Link from "next/link";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { SeverityBadge } from "@/components/admin/fraud/badges";
import { AppStatusBadge } from "@/components/admin/applications/badges";
import { applicationCode, daysWaiting, getApplications, getApplicationSummary, KIND_LABEL, TARGET_DAYS } from "@/lib/admin/applications";
import { formatDateTime } from "@/lib/admin/format";
import { caseCode, getFraudCases, getFraudSummary } from "@/lib/admin/fraud";
import { getOverviewTotals, getRecentActivity } from "@/lib/admin/overview";
import { site } from "@/lib/site";
import { requireUser } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Overview", robots: { index: false, follow: false } };

function greeting(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(now));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

const card = "rounded-2xl border border-line bg-white";
const heading = "text-base font-semibold tracking-normal text-ink";

function Stat({ label, value, href, note }: { label: string; value: number; href?: string; note?: string }) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-ink">{value.toLocaleString("en-NG")}</p>
      {note ? <p className="mt-1 text-[13px] text-muted">{note}</p> : null}
    </>
  );
  return href ? (
    <Link href={href} className={`${card} block p-5 hover:bg-pill`}>
      {body}
    </Link>
  ) : (
    <div className={`${card} p-5`}>{body}</div>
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

export default async function AdminOverviewPage() {
  const user = await requireUser();
  const now = new Date();
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }).format(now);

  const [fraud, apps, totals, priority, pending, activity] = await Promise.all([
    getFraudSummary(),
    getApplicationSummary(),
    getOverviewTotals(),
    getFraudCases({ tab: "open", search: "", severity: "", status: "", page: 1, pageSize: 5 }),
    getApplications({ tab: "pending", search: "", kind: "", reviewer: "", page: 1, pageSize: 5 }),
    getRecentActivity(8),
  ]);

  const attention: { label: string; count: number; href: string }[] = [
    { label: "Overdue fraud cases", count: fraud.overdue, href: site.admin.fraud },
    { label: "Critical cases with no analyst", count: fraud.criticalUnassigned, href: `${site.admin.fraud}?tab=critical` },
    { label: `Applications past the ${TARGET_DAYS}-day target`, count: apps.overdue, href: site.admin.applications },
  ];
  const needsAttention = attention.some((a) => a.count > 0);

  return (
    <>
      <AdminTopBar title="Overview" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div>
          <p className="text-sm text-muted">{today}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
            {greeting(now)}
            {user.firstName ? `, ${user.firstName}` : ""}
          </h1>
          <p className="mt-1 text-[15px] text-body">Here&apos;s what&apos;s happening across the SKANPROOV ecosystem today.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Stat label="Manufacturers" value={totals.manufacturers} />
          <Stat label="Retailers" value={totals.retailers} />
          <Stat label="Open fraud cases" value={fraud.open} href={site.admin.fraud} note={`${fraud.criticalUnassigned} critical unassigned`} />
          <Stat label="Verified scans" value={totals.verifiedScans} note="Genuine and safe" />
          <Stat label="Pending applications" value={apps.pending} href={site.admin.applications} note={`${apps.awaiting} awaiting information`} />
        </div>

        <section className={`${card} p-5`}>
          <h2 className={heading}>Needs attention</h2>
          {needsAttention ? (
            <ul className="mt-3 divide-y divide-row-line">
              {attention
                .filter((a) => a.count > 0)
                .map((a) => (
                  <li key={a.label}>
                    <Link href={a.href} className="flex items-center justify-between gap-3 py-3 text-sm hover:underline">
                      <span className="text-ink">{a.label}</span>
                      <span className="rounded-full bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger">{a.count}</span>
                    </Link>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">Nothing is overdue. Unreconciled payments will appear here when Payments is connected.</p>
          )}
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className={card}>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className={heading}>Priority fraud cases</h2>
              <Link href={site.admin.fraud} className="text-sm font-medium text-retail-dark hover:underline">
                View all
              </Link>
            </div>
            {priority.rows.length === 0 ? (
              <p className="px-5 py-8 text-sm text-muted">No open fraud cases.</p>
            ) : (
              <ul className="divide-y divide-row-line">
                {priority.rows.map((c) => (
                  <li key={c.id}>
                    <Link href={`${site.admin.fraud}/${c.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-pill">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">
                          {caseCode(c.caseNo)} · {c.productName}
                        </span>
                        <span className="block truncate text-[13px] text-muted">
                          Batch {c.batchNumber} · {c.analystName ?? "Unassigned"}
                        </span>
                      </span>
                      <SeverityBadge severity={c.severity} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card}>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className={heading}>Pending actions</h2>
              <Link href={site.admin.applications} className="text-sm font-medium text-retail-dark hover:underline">
                View all
              </Link>
            </div>
            {pending.rows.length === 0 ? (
              <p className="px-5 py-8 text-sm text-muted">No applications are waiting for review.</p>
            ) : (
              <ul className="divide-y divide-row-line">
                {pending.rows.map((a) => {
                  const days = daysWaiting(a.submittedAt);
                  return (
                    <li key={`${a.kind}-${a.id}`}>
                      <Link href={`${site.admin.applications}/${a.kind}/${a.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-pill">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-ink">{a.name}</span>
                          <span className="block truncate text-[13px] text-muted">
                            {applicationCode(a.appNo)} · {KIND_LABEL[a.kind]} · {days === 0 ? "today" : `${days} ${days === 1 ? "day" : "days"}`}
                          </span>
                        </span>
                        <AppStatusBadge status={a.status} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className={`${card} p-5`}>
            <h2 className={heading}>Recent activity</h2>
            {activity.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Nothing yet. Staff actions on fraud cases and applications appear here.</p>
            ) : (
              <ul className="mt-3 divide-y divide-row-line">
                {activity.map((a, i) => (
                  <li key={`${a.at}-${i}`} className="py-3">
                    <Link href={a.link} className="block hover:underline">
                      <span className="block text-sm text-ink">{a.text}</span>
                      <span className="block text-[13px] text-muted">
                        {a.actor} · {formatDateTime(a.at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <NotConnected title="Top scan location" note="Scans by city per month. Waits for a place lookup for scan locations (D02)." />
        </div>
      </main>
    </>
  );
}
