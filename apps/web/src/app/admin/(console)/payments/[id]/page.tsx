import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { InvoiceStatusBadge, PlanBadge } from "@/components/admin/billing/badges";
import { InvoiceActions } from "@/components/admin/billing/invoice-actions";
import { daysUntil, getInvoiceDetail, invoiceCode, longDay, naira, type InvoiceEvent } from "@/lib/admin/billing";
import { formatDayMonth } from "@/lib/admin/format";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };

const card = "rounded-2xl border border-line bg-white";
const cardHead = "border-b border-line px-5 py-4 text-base font-semibold tracking-normal text-ink";

type Entry = { at: string; label: string; body: string; tone: "amber" | "red" | "green" | "grey" };
const LABEL: Record<InvoiceEvent["event"], string> = { issued: "Issued", sent: "Sent", reminder: "Reminder", payment: "Payment" };
const TONE: Record<InvoiceEvent["event"], Entry["tone"]> = { issued: "grey", sent: "grey", reminder: "amber", payment: "green" };
const DOT: Record<Entry["tone"], string> = { amber: "bg-[#d99a1c]", red: "bg-danger", green: "bg-retail", grey: "bg-line-strong" };

function Field({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{name}</dt>
      <dd className="mt-0.5 text-[15px] font-medium text-ink">{children}</dd>
    </div>
  );
}

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const invoice = await getInvoiceDetail(id);
  if (!invoice) notFound();

  const code = invoiceCode(invoice.invoiceNo);
  const balance = invoice.amount - invoice.amountPaid;
  const overdue = invoice.status === "overdue";
  const owed = invoice.status !== "paid";
  const graceDays = daysUntil(invoice.graceEndsOn);
  const graceLength = Math.round((Date.parse(invoice.graceEndsOn) - Date.parse(invoice.dueOn)) / 86_400_000);
  const lastPayment = invoice.payments.find((p) => p.status === "confirmed");

  // The database logs what staff did. The overdue step follows from the due date, so it is added here.
  const entries: Entry[] = invoice.events.map((e) => ({ at: e.at, label: LABEL[e.event], body: e.body, tone: TONE[e.event] }));
  if (overdue) entries.push({ at: new Date(`${invoice.dueOn}T12:00:00+01:00`).getTime() + 86_400_000 > Date.now() ? new Date().toISOString() : new Date(new Date(`${invoice.dueOn}T12:00:00+01:00`).getTime() + 86_400_000).toISOString(), label: "Invoice overdue", body: "No payment received by the due date.", tone: "red" });
  entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return (
    <>
      <AdminTopBar title="Payment & Invoices" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href={site.admin.payments} className="hover:underline">
            Payment &amp; Invoices
          </Link>
          <span aria-hidden="true"> › </span>
          <span className="font-mono text-body">{code}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              <span className="font-mono">{code}</span> · {invoice.businessName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <PlanBadge plan={invoice.planName} />
              <InvoiceStatusBadge status={invoice.status} />
            </div>
          </div>
          <InvoiceActions invoice={invoice} />
        </div>

        <div className="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
          <div className="space-y-6">
            <section className={card} aria-labelledby="details">
              <h2 id="details" className={cardHead}>
                Invoice details
              </h2>
              <div className="p-5">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-row-line pb-5">
                  <div>
                    <p className="text-[13px] text-muted">{owed ? "Outstanding balance" : "Amount paid in full"}</p>
                    <p className={`mt-1 text-[34px] font-semibold leading-none tracking-tight ${overdue ? "text-danger" : "text-ink"}`}>{naira(owed ? balance : invoice.amount)}</p>
                  </div>
                  <p className="text-sm text-body">
                    Due <strong className={`font-semibold ${overdue ? "text-danger" : "text-ink"}`}>{longDay(invoice.dueOn)}</strong>
                  </p>
                </div>
                <dl className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-3">
                  <Field name="Invoice ID">
                    <span className="font-mono">{code}</span>
                  </Field>
                  <Field name="Business name">{invoice.businessName}</Field>
                  <Field name="Subscription plan">{invoice.planName}</Field>
                  <Field name="Issue date">{longDay(invoice.issuedOn)}</Field>
                  <Field name="Amount paid">{naira(invoice.amountPaid)}</Field>
                  <Field name="Transaction reference">{lastPayment?.reference ? <span className="font-mono">{lastPayment.reference}</span> : "Not available"}</Field>
                </dl>
              </div>
            </section>

            <section className={card} aria-labelledby="lines">
              <h2 id="lines" className={cardHead}>
                Line items
              </h2>
              <ul className="divide-y divide-row-line text-[15px]">
                {invoice.lineItems.map((l, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <span className="text-ink">
                      {l.label}
                      {l.detail ? <span className="text-body"> · {l.detail}</span> : null}
                    </span>
                    <span className="font-medium text-ink">{naira(l.amount)}</span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-4 bg-surface-soft px-5 py-3.5 font-semibold text-ink">
                  <span>Total</span>
                  <span>{naira(invoice.amount)}</span>
                </li>
              </ul>
            </section>
          </div>

          <div className="space-y-6">
            <section className={card} aria-labelledby="grace">
              <h2 id="grace" className={cardHead}>
                Grace period
              </h2>
              <div className="space-y-3 p-5">
                {owed ? (
                  <>
                    <p className="text-[15px] text-ink">
                      Deadline <strong className="font-semibold">{longDay(invoice.graceEndsOn)}</strong>{" "}
                      <span className={graceDays < 0 ? "text-danger" : "text-body"}>({graceDays < 0 ? "passed" : graceDays === 0 ? "today" : `${graceDays} ${graceDays === 1 ? "day" : "days"} left`})</span>
                    </p>
                    {/* DEFERRED(D40): restricting code generation after the grace period needs plans in the manufacturer portal (D04). */}
                    <p className="inline-flex rounded-md bg-pill px-2.5 py-1 text-xs font-medium text-muted">Code generation restriction not connected yet</p>
                    <p className="text-sm leading-relaxed text-body">The grace period is {graceLength} days after the due date (set in Settings). Restricting code generation when it passes waits for plans in the manufacturer portal.</p>
                  </>
                ) : (
                  <p className="text-sm leading-relaxed text-body">This invoice is paid, so no grace period applies.</p>
                )}
              </div>
            </section>

            <section className={card} aria-labelledby="history">
              <h2 id="history" className={cardHead}>
                Payment history
              </h2>
              <ol className="relative m-5 space-y-5 before:absolute before:bottom-2 before:left-[4px] before:top-2 before:w-px before:bg-line">
                {entries.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="relative pl-7">
                    <span aria-hidden="true" className={`absolute left-0 top-1.5 size-[9px] rounded-full ${DOT[e.tone]}`} />
                    <p className="text-[13px] text-muted">
                      {formatDayMonth(e.at)} · {e.label}
                    </p>
                    <p className="mt-0.5 text-sm text-ink">{e.body}</p>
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
