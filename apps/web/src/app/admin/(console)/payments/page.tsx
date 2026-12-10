import type { Metadata } from "next";
import Link from "next/link";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { InvoiceStatusBadge } from "@/components/admin/billing/badges";
import { BillingFilters } from "@/components/admin/billing/billing-filters";
import { NewInvoiceButton } from "@/components/admin/billing/new-invoice-button";
import { InvoiceRowAction } from "@/components/admin/billing/row-actions";
import { CheckCircleIcon, ClockIcon, ExportIcon, PaymentsIcon, XCircleIcon } from "@/components/admin/icons";
import { getBillingManufacturers, getBillingPlans, getBillingSummary, getInvoices, INVOICE_PAGE_SIZE, invoiceCode, naira, shortDay } from "@/lib/admin/billing";
import { compactNumber } from "@/lib/admin/format";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Payment & Invoices", robots: { index: false, follow: false } };

type SearchParams = { status?: string; plan?: string; period?: string; page?: string };

function Tile({ label, value, note, tone, icon }: { label: string; value: string; note: string; tone: "red" | "amber" | "pink" | "green" | "blue"; icon: React.ReactNode }) {
  const chip = { red: "bg-danger-soft text-danger", amber: "bg-amber-50 text-amber-700", pink: "bg-pink-50 text-pink-600", green: "bg-retail-soft text-retail-dark", blue: "bg-blue-50 text-blue-700" }[tone];
  const text = { red: "text-danger", amber: "text-amber-700", pink: "text-pink-600", green: "text-retail-dark", blue: "text-blue-700" }[tone];
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <span className={`grid size-9 place-items-center rounded-lg ${chip}`}>{icon}</span>
      <p className="mt-3 text-[15px] text-body">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      <p className={`mt-1 text-[13px] ${text}`}>{note}</p>
    </div>
  );
}

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const status = sp.status ?? "";
  const plan = (sp.plan ?? "").slice(0, 40);
  const period = sp.period ?? "";
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  const [summary, plans, manufacturers, { rows, total }] = await Promise.all([
    getBillingSummary(),
    getBillingPlans(),
    getBillingManufacturers(),
    getInvoices({ status, plan, period, page }),
  ]);
  const pages = Math.max(1, Math.ceil(total / INVOICE_PAGE_SIZE));

  const href = (changes: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ status, plan, period, page: String(page), ...changes }).filter(([k, v]) => v && !(k === "page" && v === "1")) as [string, string][]);
    const s = q.toString();
    return s ? `${site.admin.payments}?${s}` : site.admin.payments;
  };
  const exportHref = `${site.admin.payments}/export?${new URLSearchParams(Object.entries({ status, plan, period }).filter(([, v]) => v) as [string, string][]).toString()}`;

  return (
    <>
      <AdminTopBar title="Payment & Invoices" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-semibold tracking-tight text-ink">Payment &amp; Invoices</h1>
            <p className="mt-2 text-[15px] text-body">Monitor subscriptions, invoices, payments and failed transactions</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <NewInvoiceButton manufacturers={manufacturers} plans={plans} />
            <a href={exportHref} className="inline-flex h-11 items-center gap-2 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark">
              <ExportIcon className="size-[18px]" />
              Export List
            </a>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Tile label="Overdue Invoices" value={compactNumber(summary.overdue)} note={`${naira(summary.overdueAmount)} outstanding`} tone="red" icon={<ClockIcon />} />
          <Tile label="Pending Payment" value={compactNumber(summary.pending)} note={`${naira(summary.pendingAmount)} due`} tone="amber" icon={<ClockIcon />} />
          <Tile label="Failed Payment" value={compactNumber(summary.failed)} note={`+${summary.failedThisMonth} this month`} tone="pink" icon={<XCircleIcon />} />
          <Tile label="Paid Invoices" value={compactNumber(summary.paid)} note={`+${summary.paidThisMonth} this month`} tone="green" icon={<CheckCircleIcon />} />
          <Tile label="Total Revenue" value={`₦${compactNumber(summary.revenue)}`} note={`+${naira(summary.revenueThisMonth)} this month`} tone="blue" icon={<PaymentsIcon />} />
        </div>

        <section className="rounded-2xl border border-line bg-white">
          <div className="p-5">
            <BillingFilters plans={plans.map((p) => p.name)} />
          </div>
          {rows.length === 0 ? (
            <p role="status" className="border-t border-line px-5 py-12 text-center text-sm text-body">
              {summary.total === 0 ? "No invoices yet. Use New invoice to bill a manufacturer for their plan." : "No invoices match these filters."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-surface-soft text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">Invoice</th>
                    <th className="px-3 py-3 font-medium">Plan</th>
                    <th className="px-3 py-3 text-right font-medium">Amount</th>
                    <th className="px-3 py-3 font-medium">Issued</th>
                    <th className="px-3 py-3 font-medium">Due</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-row-line last:border-0">
                      <td className="px-5 py-4">
                        <Link href={`${site.admin.payments}/${row.id}`} className="font-medium text-ink hover:underline">
                          {row.businessName}
                        </Link>
                        <p className="font-mono text-[13px] text-muted">{invoiceCode(row.invoiceNo)}</p>
                      </td>
                      <td className="px-3 py-4 text-body">{row.planName}</td>
                      <td className="whitespace-nowrap px-3 py-4 text-right font-semibold text-ink">{naira(row.amount)}</td>
                      <td className="whitespace-nowrap px-3 py-4 text-body">{shortDay(row.issuedOn)}</td>
                      <td className={`whitespace-nowrap px-3 py-4 ${row.status === "overdue" ? "font-semibold text-danger" : "text-body"}`}>{shortDay(row.dueOn)}</td>
                      <td className="px-3 py-4">
                        <InvoiceStatusBadge status={row.status} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <InvoiceRowAction row={row} />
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
                Showing {rows.length} of {total.toLocaleString("en-NG")} {total === 1 ? "invoice" : "invoices"}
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
