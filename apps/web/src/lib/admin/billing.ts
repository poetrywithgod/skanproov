import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { INVOICE_PAGE_SIZE, type BillingPlan, type BillingSummary, type InvoiceDetail, type InvoiceRow, type InvoiceStatus } from "./billing-shared";

export * from "./billing-shared";

export const getBillingSummary = cache(async (): Promise<BillingSummary> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_billing_summary");
  if (error) console.error("Could not load the billing summary", error.message);
  const d = (data ?? {}) as Record<string, number | string | undefined>;
  const n = (key: string) => Number(d[key] ?? 0);
  return {
    overdue: n("overdue"),
    overdueAmount: n("overdue_amount"),
    pending: n("pending"),
    pendingAmount: n("pending_amount"),
    failed: n("failed"),
    failedThisMonth: n("failed_this_month"),
    paid: n("paid"),
    paidThisMonth: n("paid_this_month"),
    revenue: n("revenue"),
    revenueThisMonth: n("revenue_this_month"),
    total: n("total"),
  };
});

export type InvoiceQuery = { status: string; plan: string; period: string; page: number; pageSize?: number };

export async function getInvoices(query: InvoiceQuery): Promise<{ rows: InvoiceRow[]; total: number }> {
  const supabase = await createClient();
  const size = query.pageSize ?? INVOICE_PAGE_SIZE;
  const { data, error } = await supabase.rpc("admin_list_invoices", {
    p_status: query.status || null,
    p_plan: query.plan || null,
    p_period: query.period || null,
    p_limit: size,
    p_offset: (query.page - 1) * size,
  });
  if (error) console.error("Could not load the invoices", error.message);
  const list = (data ?? []) as {
    id: string;
    invoice_no: number;
    business_name: string;
    plan_name: string;
    amount: number | string;
    amount_paid: number | string;
    issued_on: string;
    due_on: string;
    status: InvoiceStatus;
    total: number | string;
  }[];
  return {
    rows: list.map((r) => ({
      id: r.id,
      invoiceNo: Number(r.invoice_no),
      businessName: r.business_name,
      planName: r.plan_name,
      amount: Number(r.amount),
      amountPaid: Number(r.amount_paid),
      issuedOn: r.issued_on,
      dueOn: r.due_on,
      status: r.status,
    })),
    total: list.length > 0 ? Number(list[0]?.total ?? 0) : 0,
  };
}

export const getBillingPlans = cache(async (): Promise<BillingPlan[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_billing_plans");
  if (error) console.error("Could not load the plans", error.message);
  return ((data ?? []) as { id: string; name: string; monthly_price: number | string; overage_per_code: number | string }[]).map((p) => ({
    id: p.id,
    name: p.name,
    monthlyPrice: Number(p.monthly_price),
    overagePerCode: Number(p.overage_per_code),
  }));
});

export async function getBillingManufacturers(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_billing_manufacturers");
  if (error) console.error("Could not load the manufacturers", error.message);
  return (data ?? []) as { id: string; name: string }[];
}

export type RawDetail = {
  id: string;
  invoice_no: number;
  business_name: string;
  plan_name: string;
  line_items: { label: string; detail: string | null; amount: number | string }[];
  amount: number | string;
  amount_paid: number | string;
  status: InvoiceStatus;
  issued_on: string;
  due_on: string;
  grace_ends_on: string;
  sent_at: string | null;
  paid_at: string | null;
  payments: { payment_no: number; amount: number | string; method: "bank_transfer" | "card"; status: "confirmed" | "failed"; reference: string | null; failure_reason: string | null; received_on: string; created_at: string }[];
  events: { event: "issued" | "sent" | "reminder" | "payment"; body: string; at: string; actor: string | null }[];
};

/** Turns what the database returns for one invoice into the shape the screens use. */
export function toInvoiceDetail(d: RawDetail): InvoiceDetail {
  return {
    id: d.id,
    invoiceNo: Number(d.invoice_no),
    businessName: d.business_name,
    planName: d.plan_name,
    lineItems: d.line_items.map((l) => ({ label: l.label, detail: l.detail, amount: Number(l.amount) })),
    amount: Number(d.amount),
    amountPaid: Number(d.amount_paid),
    status: d.status,
    issuedOn: d.issued_on,
    dueOn: d.due_on,
    graceEndsOn: d.grace_ends_on,
    sentAt: d.sent_at,
    paidAt: d.paid_at,
    payments: d.payments.map((p) => ({
      paymentNo: Number(p.payment_no),
      amount: Number(p.amount),
      method: p.method,
      status: p.status,
      reference: p.reference,
      failureReason: p.failure_reason,
      receivedOn: p.received_on,
      createdAt: p.created_at,
    })),
    events: d.events,
  };
}

export async function getInvoiceDetail(id: string): Promise<InvoiceDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_invoice_detail", { p_id: id });
  if (error) console.error("Could not load the invoice", error.message);
  return data ? toInvoiceDetail(data as RawDetail) : null;
}
