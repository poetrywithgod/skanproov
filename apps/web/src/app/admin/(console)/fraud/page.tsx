import type { Metadata } from "next";
import Link from "next/link";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { SeverityBadge, StatusBadge } from "@/components/admin/fraud/badges";
import { CaseActions } from "@/components/admin/fraud/case-actions";
import { FraudFilters } from "@/components/admin/fraud/fraud-filters";
import { caseCode, FRAUD_TABS, getFraudCases, getFraudSummary, getStaff, PAGE_SIZE, type FraudTab } from "@/lib/admin/fraud";
import { AlertIcon, CheckCircleIcon, DownloadIcon, FraudIcon, NoteIcon } from "@/components/admin/icons";
import { formatDate } from "@/lib/admin/format";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Fraud Cases", robots: { index: false, follow: false } };

type Search = { tab?: string; q?: string; severity?: string; status?: string; page?: string };

function Tile({ label, value, note, warn, icon }: { label: string; value: number; note: string; warn?: boolean; icon: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        <span className={`grid size-9 place-items-center rounded-lg ${warn ? "bg-danger-soft text-danger" : "bg-retail-soft text-retail-dark"}`}>{icon}</span>
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      <p className={`mt-1 text-[13px] ${warn ? "text-danger" : "text-muted"}`}>{note}</p>
    </div>
  );
}

export default async function FraudCasesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const tab: FraudTab = FRAUD_TABS.some((t) => t.id === sp.tab) ? (sp.tab as FraudTab) : "open";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const query = { tab, search: (sp.q ?? "").slice(0, 80), severity: sp.severity ?? "", status: sp.status ?? "", page };

  const [summary, { rows, total }, staff] = await Promise.all([getFraudSummary(), getFraudCases(query), getStaff()]);
  const counts: Record<FraudTab, number> = { open: summary.open, critical: summary.critical, unassigned: summary.unassigned, resolved: summary.resolved };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);

  const href = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const merged = { tab: tab === "open" ? undefined : tab, q: query.search, severity: query.severity, status: query.status, page: undefined, ...changes };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v);
    const s = next.toString();
    return s ? `${site.admin.fraud}?${s}` : site.admin.fraud;
  };

  return (
    <>
      <AdminTopBar title="Fraud" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Fraud Cases</h1>
            <p className="mt-1 text-[15px] text-body">Review suspected counterfeits, assign an analyst and set how urgent each case is.</p>
          </div>
          <a
            href={`${site.admin.fraud}/export?${new URLSearchParams(Object.entries({ tab, q: query.search, severity: query.severity, status: query.status }).filter(([, v]) => v)).toString()}`}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-medium text-retail-dark hover:bg-pill"
          >
            <DownloadIcon className="size-[18px]" />
            Export Cases
          </a>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Tile label="Open Cases" value={summary.open} note={`${summary.overdue} overdue`} warn={summary.overdue > 0} icon={<FraudIcon />} />
          <Tile label="Critical" value={summary.critical} note={`${summary.criticalUnassigned} unassigned`} warn={summary.criticalUnassigned > 0} icon={<AlertIcon />} />
          <Tile label="Resolved" value={summary.resolved} note={`${summary.resolvedThisMonth} this month`} icon={<CheckCircleIcon />} />
          <Tile label="Total Cases" value={summary.total} note={`${summary.totalThisMonth} this month`} icon={<NoteIcon />} />
        </div>

        <section className="rounded-2xl border border-line bg-white">
          <div className="space-y-4 border-b border-line p-4 sm:p-5">
            <nav aria-label="Case groups" className="flex gap-1 overflow-x-auto">
              {FRAUD_TABS.map((t) => (
                <Link
                  key={t.id}
                  href={href({ tab: t.id === "open" ? undefined : t.id })}
                  aria-current={t.id === tab ? "page" : undefined}
                  className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium ${t.id === tab ? "bg-retail-soft text-retail-dark" : "text-body hover:bg-pill"}`}
                >
                  {t.label} <span className="ml-1 text-muted">{counts[t.id]}</span>
                </Link>
              ))}
            </nav>
            <FraudFilters />
          </div>

          {rows.length === 0 ? (
            <p className="px-5 py-14 text-center text-[15px] text-muted">
              {summary.total === 0 ? "No fraud cases yet. A case opens when someone reports a suspected fake or a tampered seal on a product we know." : "No cases match these filters."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">Case ID</th>
                    <th className="px-3 py-3 font-medium">Product / Batch No.</th>
                    <th className="px-3 py-3 font-medium">Manufacturer</th>
                    <th className="px-3 py-3 font-medium">Severity</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Analyst</th>
                    <th className="px-3 py-3 font-medium">Reported</th>
                    <th className="px-5 py-3 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-row-line last:border-0">
                      <td className={`px-5 py-4 font-medium text-ink ${row.overdue ? "border-l-4 border-l-danger" : "border-l-4 border-l-transparent"}`}>
                        <Link href={`${site.admin.fraud}/${row.id}`} className="hover:underline">
                          {caseCode(row.caseNo)}
                        </Link>
                        {row.overdue ? <p className="mt-0.5 text-xs font-medium text-danger">Overdue</p> : null}
                      </td>
                      <td className="px-3 py-4">
                        <p className="font-medium text-ink">{row.productName}</p>
                        <p className="text-[13px] text-muted">Batch {row.batchNumber}</p>
                      </td>
                      <td className="px-3 py-4 text-body">{row.manufacturerName}</td>
                      <td className="px-3 py-4">
                        <SeverityBadge severity={row.severity} />
                      </td>
                      <td className="px-3 py-4">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-3 py-4 text-body">{row.analystName ?? <span className="text-muted">Unassigned</span>}</td>
                      <td className="whitespace-nowrap px-3 py-4 text-body">{formatDate(row.openedAt)}</td>
                      <td className="px-5 py-4">
                        <CaseActions row={row} staff={staff} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {total > 0 ? (
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-sm text-body">
              <p>
                Showing {from}–{to} of {total} {total === 1 ? "case" : "cases"}
              </p>
              <div className="flex gap-2">
                {page > 1 ? (
                  <Link href={href({ page: String(page - 1) })} className="rounded-lg border border-line px-3.5 py-1.5 hover:bg-pill">
                    Previous
                  </Link>
                ) : null}
                {page < pages ? (
                  <Link href={href({ page: String(page + 1) })} className="rounded-lg border border-line px-3.5 py-1.5 hover:bg-pill">
                    Next
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      </main>
    </>
  );
}
