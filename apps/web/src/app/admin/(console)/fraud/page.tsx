import type { Metadata } from "next";
import Link from "next/link";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { SeverityBadge, StatusBadge } from "@/components/admin/fraud/badges";
import { CaseActions } from "@/components/admin/fraud/case-actions";
import { FraudFilters } from "@/components/admin/fraud/fraud-filters";
import { caseCode, FRAUD_TABS, getFraudCases, getFraudSummary, getStaff, PAGE_SIZE, type FraudTab } from "@/lib/admin/fraud";
import { dueLabel, formatDate } from "@/lib/admin/format";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Fraud cases", robots: { index: false, follow: false } };

type Search = { tab?: string; q?: string; severity?: string; status?: string; page?: string };

function Tile({ label, value, note, warn }: { label: string; value: number; note: string; warn?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-ink">{value}</p>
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
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Fraud cases</h1>
          <p className="mt-1 text-[15px] text-body">Review suspected counterfeits, assign an analyst and set how urgent each case is.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Tile label="Open cases" value={summary.open} note={`${summary.overdue} overdue`} warn={summary.overdue > 0} />
          <Tile label="Critical" value={summary.critical} note={`${summary.criticalUnassigned} unassigned`} warn={summary.criticalUnassigned > 0} />
          <Tile label="Resolved" value={summary.resolved} note={`${summary.resolvedThisMonth} this month`} />
          <Tile label="Total cases" value={summary.total} note={`${summary.totalThisMonth} this month`} />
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
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">Case</th>
                    <th className="px-3 py-3 font-medium">Product</th>
                    <th className="px-3 py-3 font-medium">Severity</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Analyst</th>
                    <th className="px-3 py-3 font-medium">Opened</th>
                    <th className="px-5 py-3 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-row-line last:border-0">
                      <td className="px-5 py-4 font-medium text-ink">
                        <Link href={`${site.admin.fraud}/${row.id}`} className="hover:underline">
                          {caseCode(row.caseNo)}
                        </Link>
                      </td>
                      <td className="px-3 py-4">
                        <p className="font-medium text-ink">{row.productName}</p>
                        <p className="text-[13px] text-muted">
                          Batch {row.batchNumber} · {row.manufacturerName}
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        <SeverityBadge severity={row.severity} />
                        {row.status !== "resolved" ? <p className={`mt-1 text-xs ${row.overdue ? "text-danger" : "text-muted"}`}>{dueLabel(row.dueAt)}</p> : null}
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
                Showing {from}–{to} of {total}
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
