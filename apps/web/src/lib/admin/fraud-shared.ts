import type { FraudClassification, FraudSeverity, FraudStatus } from "@skanproov/validation";

export type { FraudClassification, FraudSeverity, FraudStatus };

export const CLASSIFICATION_LABEL: Record<FraudClassification, string> = {
  confirmed_counterfeit: "Confirmed counterfeit",
  product_leak: "Product leak",
  suspicious: "Suspicious",
  false_alarm: "False alarm",
};

export type FraudTab = "open" | "critical" | "unassigned" | "resolved";
export const FRAUD_TABS: readonly { id: FraudTab; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "critical", label: "Critical" },
  { id: "unassigned", label: "Unassigned" },
  { id: "resolved", label: "Resolved" },
];

export const SEVERITY_LABEL: Record<FraudSeverity, string> = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };

/** How long staff have to respond, by severity. The database sets the deadline from the same rule. */
export const SEVERITY_WINDOW: Record<FraudSeverity, string> = {
  critical: "Respond within 24 hours",
  high: "Respond within 48 hours",
  medium: "Respond within 5 days",
  low: "Monitor only, no deadline",
};

/** What each level means and how long the team has to respond, as shown in the Update severity pop-up. */
export const SEVERITY_HELP: Record<FraudSeverity, string> = {
  critical: "Health risk or spreading across regions. Respond within 24h.",
  high: "Confirmed pattern in multiple locations. Respond within 48h.",
  medium: "Isolated but credible reports. Respond within 5 days.",
  low: "Weak signal, monitor only.",
};

export const STATUS_LABEL: Record<FraudStatus, string> = {
  open: "Open",
  under_investigation: "Under Investigation",
  awaiting_manufacturer: "Awaiting Manufacturer Response",
  needs_more_data: "Needs More Data",
  resolved: "Resolved",
};

export type FraudSummary = {
  open: number;
  overdue: number;
  critical: number;
  criticalUnassigned: number;
  unassigned: number;
  resolved: number;
  resolvedThisMonth: number;
  total: number;
  totalThisMonth: number;
};

export type FraudCaseRow = {
  id: string;
  caseNo: number;
  productName: string;
  batchNumber: string;
  manufacturerName: string;
  severity: FraudSeverity;
  status: FraudStatus;
  analystId: string | null;
  analystName: string | null;
  openedAt: string;
  dueAt: string | null;
  overdue: boolean;
  scanCount: number;
};

export type RelatedCase = { id: string; caseNo: number; productName: string; batchNumber: string; severity: FraudSeverity; status: FraudStatus; openedAt: string };

export type StaffMember = { id: string; name: string; openCases: number };

/** What each classification means, as shown in the Classify and Close pop-ups. */
export const CLASSIFICATION_HELP: Record<FraudClassification, string> = {
  confirmed_counterfeit: "Product is not made by the manufacturer",
  product_leak: "Genuine product sold outside the approved channel",
  suspicious: "Signs of fraud, not yet proven",
  false_alarm: "Scans have a valid explanation",
};

export const PAGE_SIZE = 5;

/** FC-0007 */
export function caseCode(caseNo: number): string {
  return `FC-${String(caseNo).padStart(4, "0")}`;
}
