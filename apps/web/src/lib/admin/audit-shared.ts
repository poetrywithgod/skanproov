export const AUDIT_PAGE_SIZE = 20;

export type AuditSource = "fraud" | "applications" | "payments" | "staff";

export const AUDIT_SOURCES: readonly { id: AuditSource; label: string }[] = [
  { id: "fraud", label: "Fraud" },
  { id: "applications", label: "Applications" },
  { id: "payments", label: "Payment & Invoices" },
  { id: "staff", label: "Staff & Settings" },
];

export const AUDIT_PERIODS: readonly { id: string; label: string }[] = [
  { id: "", label: "All time" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
  { id: "year", label: "This year" },
];

export type AuditRow = {
  id: string;
  source: AuditSource;
  event: string;
  body: string;
  actorName: string;
  subject: string;
  happenedAt: string;
};

/** What each recorded event is called on screen. An event that is not listed shows as a plain sentence. */
const EVENT_LABEL: Record<AuditSource, Record<string, string>> = {
  fraud: {
    observation: "Note added",
    evidence: "Evidence added",
    action: "Action recorded",
    system: "Case updated",
  },
  applications: {
    assigned: "Reviewer assigned",
    info_requested: "Information requested",
    info_received: "Information received",
    approved: "Approved",
    rejected: "Rejected",
  },
  payments: {
    issued: "Invoice created",
    sent: "Invoice sent",
    reminder: "Reminder sent",
    payment: "Payment recorded",
  },
  staff: {
    invited: "Staff invited",
    invitation_cancelled: "Invitation cancelled",
    joined: "Staff joined",
    suspended: "Staff suspended",
    reinstated: "Staff reinstated",
    removed: "Staff removed",
    session_revoked: "Device signed out",
    role_requested: "Role change requested",
    role_changed: "Role changed",
    thresholds_proposed: "Thresholds proposed",
    thresholds_changed: "Thresholds changed",
    settings_changed: "Settings changed",
  },
};

export function eventLabel(source: AuditSource, event: string): string {
  const known = EVENT_LABEL[source][event];
  if (known) return known;
  const text = event.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function sourceLabel(source: AuditSource): string {
  return AUDIT_SOURCES.find((s) => s.id === source)?.label ?? source;
}

export function isAuditSource(value: string): value is AuditSource {
  return AUDIT_SOURCES.some((s) => s.id === value);
}
