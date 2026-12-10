import { INVOICE_STATUS_LABEL, type InvoiceStatus } from "@/lib/admin/billing-shared";

const STATUS_STYLE: Record<InvoiceStatus, string> = {
  overdue: "bg-danger-soft text-danger",
  failed: "bg-danger-soft text-danger",
  pending: "bg-amber-50 text-amber-800",
  under_review: "bg-blue-50 text-blue-700",
  paid: "bg-retail-soft text-retail-dark",
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[status]}`}>{INVOICE_STATUS_LABEL[status]}</span>;
}

export function PlanBadge({ plan }: { plan: string }) {
  return <span className="inline-flex rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">{plan}</span>;
}
