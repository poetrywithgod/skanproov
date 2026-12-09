import type { Metadata } from "next";
import Link from "next/link";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { ApplicationFilters } from "@/components/admin/applications/filters";
import { AppStatusBadge } from "@/components/admin/applications/badges";
import { ApplicationRowActions } from "@/components/admin/applications/row-actions";
import { DownloadIcon } from "@/components/admin/icons";
import { formatDate } from "@/lib/admin/format";
import { getStaff } from "@/lib/admin/fraud";
import { APP_PAGE_SIZE, APPLICATION_TABS, applicationCode, daysWaiting, getApplications, getApplicationSummary, KIND_LABEL, TARGET_DAYS, type ApplicationTab } from "@/lib/admin/applications";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Applications", robots: { index: false, follow: false } };

type Search = { tab?: string; q?: string; kind?: string; reviewer?: string; page?: string };

function Tile({ label, value, note, tone }: { label: string; value: number; note: string; tone?: "warn" | "amber" | "good" | "blue" | "muted" }) {
  const color = tone === "warn" ? "text-danger" : tone === "amber" ? "text-warn" : tone === "good" ? "text-retail-dark" : tone === "blue" ? "text-blue-700" : "text-muted";
  return (
    <div className="p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      <p className={`mt-1 text-[13px] ${color}`}>{note}</p>
    </div>
  );
}

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const tab: ApplicationTab = APPLICATION_TABS.some((t) => t.id === sp.tab) ? (sp.tab as ApplicationTab) : "open";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const query = { tab, search: (sp.q ?? "").slice(0, 80), kind: sp.kind ?? "", reviewer: sp.reviewer ?? "", page };

  const [summary, { rows, total }, staff] = await Promise.all([getApplicationSummary(), getApplications(query), getStaff()]);
  const counts: Partial<Record<ApplicationTab, number>> = { open: summary.open, pending: summary.pending, awaiting: summary.awaiting };
  const pages = Math.max(1, Math.ceil(total / APP_PAGE_SIZE));
  const open = tab === "open" || tab === "pending" || tab === "awaiting";

  const href = (changes: Record<string, string | undefined>, base: string = site.admin.applications) => {
    const next = new URLSearchParams();
    const merged = { tab: tab === "open" ? undefined : tab, q: query.search, kind: query.kind, reviewer: query.reviewer, page: undefined, ...changes };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v);
    const s = next.toString();
    return s ? `${base}?${s}` : base;
  };

  return (
    <>
      <AdminTopBar title="Applications" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-muted">Onboarding</p>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Applications</h1>
            <p className="mt-1 text-[15px] text-body">Review and approve manufacturer and retailer registrations.</p>
          </div>
          <a href={href({ page: undefined }, `${site.admin.applications}/export`)} className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-medium text-retail-dark hover:bg-pill">
            <DownloadIcon className="size-[18px]" />
            Export list
          </a>
        </div>

        <div className="grid divide-y divide-line rounded-2xl border border-line bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-5">
          <Tile label="Pending review" value={summary.pending} note={`${summary.overdue} over ${TARGET_DAYS}-day target`} tone={summary.overdue > 0 ? "warn" : "muted"} />
          <Tile label="Awaiting information" value={summary.awaiting} note="Applicant to respond" tone="amber" />
          <Tile label="Approved" value={summary.approved} note={`+${summary.approvedThisMonth} this month`} tone="good" />
          <Tile label="Rejected" value={summary.rejected} note={`+${summary.rejectedThisMonth} this month`} tone="muted" />
          <Tile label="Total received" value={summary.total} note={`+${summary.totalThisMonth} this month`} tone="blue" />
        </div>

        <section className="rounded-2xl border border-line bg-white">
          <div className="space-y-4 border-b border-line p-4 sm:p-5">
            <nav aria-label="Application groups" className="flex gap-6 overflow-x-auto border-b border-line">
              {APPLICATION_TABS.map((t) => (
                <Link
                  key={t.id}
                  href={href({ tab: t.id === "open" ? undefined : t.id })}
                  aria-current={t.id === tab ? "page" : undefined}
                  className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-3 pt-1 text-sm font-medium ${t.id === tab ? "border-retail text-retail-dark" : "border-transparent text-body hover:text-ink"}`}
                >
                  {t.label}
                  {counts[t.id] !== undefined ? <span className={`grid min-w-6 place-items-center rounded-full px-1.5 py-0.5 text-xs ${t.id === tab ? "bg-retail-soft text-retail-dark" : "bg-pill text-body"}`}>{counts[t.id]}</span> : null}
                </Link>
              ))}
            </nav>
            <ApplicationFilters staff={staff} />
          </div>

          {rows.length === 0 ? (
            <p className="px-5 py-14 text-center text-[15px] text-muted">
              {summary.total === 0 ? "No applications yet. They appear here when a manufacturer or retailer submits their details." : "No applications match these filters."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">Application</th>
                    <th className="px-3 py-3 font-medium">Submitted</th>
                    <th className="px-3 py-3 font-medium">Waiting</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Reviewer</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const days = daysWaiting(row.submittedAt);
                    const over = days - TARGET_DAYS;
                    const isOpen = row.status === "pending" || row.status === "awaiting_information";
                    return (
                      <tr key={`${row.kind}-${row.id}`} className="border-b border-row-line last:border-0">
                        <td className={`border-l-4 px-5 py-4 ${isOpen && over > 0 ? "border-l-danger" : "border-l-transparent"}`}>
                          <Link href={`${site.admin.applications}/${row.kind}/${row.id}`} className="font-medium text-ink hover:underline">
                            {row.name}
                          </Link>
                          <p className="text-[13px] text-muted">
                            {applicationCode(row.appNo)} · {KIND_LABEL[row.kind]}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-body">{formatDate(row.submittedAt)}</td>
                        <td className="px-3 py-4">
                          {isOpen ? (
                            <>
                              <p className={over > 0 ? "font-semibold text-danger" : "text-body"}>{days === 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"}`}</p>
                              {over > 0 ? <p className="text-xs text-danger">{over} over target</p> : null}
                            </>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="px-3 py-4">
                          <AppStatusBadge status={row.status} />
                        </td>
                        <td className="px-3 py-4 text-body">{row.reviewerName ?? <span className="rounded-full bg-danger-soft px-2.5 py-1 text-xs font-medium text-danger">Unassigned</span>}</td>
                        <td className="px-5 py-4">
                          <ApplicationRowActions row={row} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {total > 0 ? (
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-sm text-body">
              <p>
                Showing {rows.length} of {total}
                {open ? ` · oldest first · ${TARGET_DAYS}-day service target` : ""}
              </p>
              <div className="flex gap-2">
                {page > 1 ? (
                  <Link href={href({ page: String(page - 1) })} className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-retail-dark hover:bg-pill">
                    Previous
                  </Link>
                ) : (
                  <span className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-muted/60">Previous</span>
                )}
                {page < pages ? (
                  <Link href={href({ page: String(page + 1) })} className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-retail-dark hover:bg-pill">
                    Next
                  </Link>
                ) : (
                  <span className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-muted/60">Next</span>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </main>
    </>
  );
}
