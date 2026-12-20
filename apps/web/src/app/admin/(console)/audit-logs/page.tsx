import type { Metadata } from "next";
import Link from "next/link";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { AuditFilters } from "@/components/admin/audit/audit-filters";
import { ExportIcon } from "@/components/admin/icons";
import {
  AUDIT_PAGE_SIZE,
  eventLabel,
  getAuditLog,
  isAuditSource,
  sourceLabel,
  type AuditSource,
} from "@/lib/admin/audit";
import { formatDateTime } from "@/lib/admin/format";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Audit Logs", robots: { index: false, follow: false } };

type SearchParams = { q?: string; source?: string; period?: string; page?: string };

const SOURCE_TONE: Record<AuditSource, string> = {
  fraud: "bg-danger-soft text-danger",
  applications: "bg-blue-50 text-blue-700",
  payments: "bg-amber-50 text-amber-700",
  staff: "bg-retail-soft text-retail-dark",
};

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const source = sp.source && isAuditSource(sp.source) ? sp.source : "";
  const period = sp.period ?? "";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  const { rows, total } = await getAuditLog({ source, q, period, page });
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const filtered = Boolean(q || source || period);

  const href = (changes: Record<string, string | undefined>) => {
    const query = new URLSearchParams(
      Object.entries({ q, source, period, page: String(page), ...changes }).filter(
        ([k, v]) => v && !(k === "page" && v === "1"),
      ) as [string, string][],
    );
    const s = query.toString();
    return s ? `${site.admin.audit}?${s}` : site.admin.audit;
  };
  const exportHref = `${site.admin.audit}/export?${new URLSearchParams(Object.entries({ q, source, period }).filter(([, v]) => v) as [string, string][]).toString()}`;

  return (
    <>
      <AdminTopBar title="Audit Logs" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-semibold tracking-tight text-ink">Audit Logs</h1>
            <p className="mt-2 text-[15px] text-body">
              Who did what across fraud cases, applications, invoices and staff. Entries cannot be
              changed or deleted here.
            </p>
          </div>
          <a
            href={exportHref}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark"
          >
            <ExportIcon className="size-[18px]" />
            Export List
          </a>
        </div>

        <section className="rounded-2xl border border-line bg-white">
          <div className="p-5">
            <AuditFilters />
          </div>
          {rows.length === 0 ? (
            <p
              role="status"
              className="border-t border-line px-5 py-12 text-center text-sm text-body"
            >
              {filtered ? "No entries match these filters." : "Nothing has been recorded yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-surface-soft text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">When</th>
                    <th className="px-3 py-3 font-medium">Area</th>
                    <th className="px-3 py-3 font-medium">What happened</th>
                    <th className="px-3 py-3 font-medium">Regarding</th>
                    <th className="px-5 py-3 font-medium">By</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={`${row.source}-${row.id}`}
                      className="border-b border-row-line align-top last:border-0"
                    >
                      <td className="whitespace-nowrap px-5 py-4 text-body">
                        {formatDateTime(row.happenedAt)}
                      </td>
                      <td className="px-3 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${SOURCE_TONE[row.source]}`}
                        >
                          {sourceLabel(row.source)}
                        </span>
                      </td>
                      <td className="max-w-md px-3 py-4">
                        <p className="font-medium text-ink">{eventLabel(row.source, row.event)}</p>
                        {row.body ? (
                          <p className="mt-0.5 line-clamp-2 break-words text-[13px] text-body">
                            {row.body}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-4 text-body">{row.subject}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-body">{row.actorName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {total > 0 ? (
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-sm text-body">
              <p>
                Showing {rows.length} of {total.toLocaleString("en-NG")}{" "}
                {total === 1 ? "entry" : "entries"}
              </p>
              <div className="flex gap-2">
                {page > 1 ? (
                  <Link
                    href={href({ page: String(page - 1) })}
                    className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-retail-dark hover:bg-pill"
                  >
                    Previous
                  </Link>
                ) : (
                  <span className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-muted/60">
                    Previous
                  </span>
                )}
                {page < pages ? (
                  <Link
                    href={href({ page: String(page + 1) })}
                    className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-retail-dark hover:bg-pill"
                  >
                    Next
                  </Link>
                ) : (
                  <span className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-muted/60">
                    Next
                  </span>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </main>
    </>
  );
}
