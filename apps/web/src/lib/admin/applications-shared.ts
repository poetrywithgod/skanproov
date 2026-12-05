import type { ApplicationKind, ApplicationStatus } from "@skanproov/validation";

export type { ApplicationKind, ApplicationStatus };

/** Days a review should take, from submission. */
export const TARGET_DAYS = 5;
export const APP_PAGE_SIZE = 10;

export type ApplicationTab = "open" | "pending" | "awaiting" | "approved" | "rejected";
export const APPLICATION_TABS: readonly { id: ApplicationTab; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "pending", label: "Pending review" },
  { id: "awaiting", label: "Awaiting info" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

export const APP_STATUS_LABEL: Record<ApplicationStatus, string> = {
  pending: "Pending review",
  awaiting_information: "Awaiting information",
  approved: "Approved",
  rejected: "Rejected",
};

export const KIND_LABEL: Record<ApplicationKind, string> = { manufacturer: "Manufacturer", retailer: "Retailer" };

export type ApplicationSummary = {
  pending: number;
  overdue: number;
  awaiting: number;
  open: number;
  approved: number;
  approvedThisMonth: number;
  rejected: number;
  rejectedThisMonth: number;
  total: number;
  totalThisMonth: number;
};

export type ApplicationRow = {
  kind: ApplicationKind;
  id: string;
  appNo: number;
  name: string;
  status: ApplicationStatus;
  submittedAt: string;
  reviewerId: string | null;
  reviewerName: string | null;
};

export type ApplicationDocument = { kind: string; fileName: string; sizeBytes: number; path: string; uploadedAt: string };
export type ApplicationEvent = { at: string; event: string; body: string | null; actor: string | null };

export type ApplicationDetail = {
  kind: ApplicationKind;
  id: string;
  appNo: number;
  name: string;
  status: ApplicationStatus;
  submittedAt: string;
  reviewerId: string | null;
  reviewNote: string | null;
  infoRequest: string | null;
  business: { type: string; address: string; contact: string | null; email: string | null; phone: string | null };
  registration: { rcNumber: string | null; regulatoryNumber: string | null; tin: string | null; yearIncorporated: number | null };
  documents: ApplicationDocument[];
  history: ApplicationEvent[];
};

export const DOCUMENT_LABEL: Record<string, string> = {
  registration_certificate: "Certificate of incorporation",
  regulatory_certificate: "Regulatory certificate",
  tax_clearance: "Tax clearance certificate",
  director_id: "Director ID",
  premises_photo: "Premises photo",
};

export const EVENT_LABEL: Record<string, string> = {
  submitted: "Submitted",
  assigned: "Assigned",
  info_requested: "Information requested",
  info_received: "Applicant response",
  approved: "Approved",
  rejected: "Rejected",
};

/** AP-1001 */
export function applicationCode(appNo: number): string {
  return `AP-${appNo}`;
}

const DAY = 24 * 60 * 60 * 1000;

/** Whole days since the application was submitted (0 = today). */
export function daysWaiting(submittedAt: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(submittedAt).getTime()) / DAY));
}
