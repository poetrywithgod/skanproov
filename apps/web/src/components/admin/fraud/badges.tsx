import { SEVERITY_LABEL, STATUS_LABEL, type FraudSeverity, type FraudStatus } from "@/lib/admin/fraud-shared";

const SEVERITY_STYLE: Record<FraudSeverity, string> = {
  critical: "bg-danger-soft text-danger",
  high: "bg-warn-soft text-warn",
  medium: "bg-amber-50 text-amber-800",
  low: "bg-retail-soft text-retail-dark",
};

export function SeverityBadge({ severity }: { severity: FraudSeverity }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${SEVERITY_STYLE[severity]}`}>{SEVERITY_LABEL[severity]}</span>;
}

const STATUS_STYLE: Record<FraudStatus, string> = {
  open: "bg-blue-50 text-blue-700",
  under_investigation: "bg-blue-50 text-blue-700",
  awaiting_manufacturer: "bg-amber-50 text-amber-800",
  needs_more_data: "bg-blue-50 text-blue-700",
  resolved: "bg-retail-soft text-retail-dark",
};

export function StatusBadge({ status }: { status: FraudStatus }) {
  const style = STATUS_STYLE[status];
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${style}`}>{STATUS_LABEL[status]}</span>;
}
