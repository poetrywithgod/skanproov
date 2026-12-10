// Types and wording for Payment & Invoices. Shared by server pages and client pop-ups.

export const INVOICE_PAGE_SIZE = 8;
export const GRACE_DAYS = 14;

export type InvoiceStatus = "overdue" | "pending" | "failed" | "under_review" | "paid";

export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  overdue: "Overdue",
  pending: "Pending",
  failed: "Failed",
  under_review: "Under Review",
  paid: "Paid",
};

export const PERIODS: readonly { id: string; label: string }[] = [
  { id: "", label: "All time" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
  { id: "year", label: "This year" },
];

export type BillingSummary = {
  overdue: number;
  overdueAmount: number;
  pending: number;
  pendingAmount: number;
  failed: number;
  failedThisMonth: number;
  paid: number;
  paidThisMonth: number;
  revenue: number;
  revenueThisMonth: number;
  total: number;
};

export type InvoiceRow = {
  id: string;
  invoiceNo: number;
  businessName: string;
  planName: string;
  amount: number;
  amountPaid: number;
  issuedOn: string;
  dueOn: string;
  status: InvoiceStatus;
};

export type LineItem = { label: string; detail: string | null; amount: number };

export type PaymentRecord = {
  paymentNo: number;
  amount: number;
  method: "bank_transfer" | "card";
  status: "confirmed" | "failed";
  reference: string | null;
  failureReason: string | null;
  receivedOn: string;
  createdAt: string;
};

export type InvoiceEvent = { event: "issued" | "sent" | "reminder" | "payment"; body: string; at: string; actor: string | null };

export type InvoiceDetail = {
  id: string;
  invoiceNo: number;
  businessName: string;
  planName: string;
  lineItems: LineItem[];
  amount: number;
  amountPaid: number;
  status: InvoiceStatus;
  issuedOn: string;
  dueOn: string;
  graceEndsOn: string;
  sentAt: string | null;
  paidAt: string | null;
  payments: PaymentRecord[];
  events: InvoiceEvent[];
};

export type BillingPlan = { id: string; name: string; monthlyPrice: number; overagePerCode: number };

export const invoiceCode = (no: number) => `INV-${no}`;
export const transactionCode = (no: number) => `TX-${no}`;

/** "₦895,000". Kobo only show when there are some. */
export function naira(value: number): string {
  const whole = Math.abs(value % 1) < 0.005;
  return `₦${value.toLocaleString("en-NG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** A date column such as "2026-10-01", shown as "01 Oct". Read as a Lagos calendar day so it never shifts. */
export function shortDay(day: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "Africa/Lagos" }).format(new Date(`${day}T12:00:00+01:00`));
}

/** "28 Oct 2026" */
export function longDay(day: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Lagos" }).format(new Date(`${day}T12:00:00+01:00`));
}

/** Whole days from today (Lagos) to a date column. Negative once it has passed. */
export function daysUntil(day: string, now = Date.now()): number {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(now);
  return Math.round((new Date(`${day}T12:00:00+01:00`).getTime() - new Date(`${today}T12:00:00+01:00`).getTime()) / 86_400_000);
}
