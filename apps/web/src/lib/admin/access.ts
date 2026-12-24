import { STAFF_ROLE_IDS } from "@skanproov/validation";

/** Which console screens each staff role can open. The web app checks this; the database also blocks suspended staff everywhere and limits Staff and Settings to Super Admins. */
export type StaffRole = (typeof STAFF_ROLE_IDS)[number];
export type Area = "overview" | "fraud" | "applications" | "manufacturers" | "retailers" | "payments" | "staff" | "audit" | "settings";

export const ROLE_LABEL: Record<StaffRole, string> = {
  super_admin: "Super Admin",
  fraud_analyst: "Fraud Analyst",
  onboarding_officer: "Onboarding Officer",
  finance_officer: "Finance Officer",
  support_officer: "Support Officer",
};

export const AREA_LABEL: Record<Area, string> = {
  overview: "Overview",
  fraud: "Fraud",
  applications: "Applications",
  manufacturers: "Manufacturers",
  retailers: "Retailers",
  payments: "Payment & Invoices",
  staff: "Staff & Permissions",
  audit: "Audit Logs",
  settings: "Settings",
};

export const ROLE_AREAS: Record<StaffRole, readonly Area[]> = {
  super_admin: ["overview", "fraud", "applications", "manufacturers", "retailers", "payments", "staff", "audit", "settings"],
  fraud_analyst: ["overview", "fraud"],
  onboarding_officer: ["overview", "applications", "manufacturers", "retailers"],
  finance_officer: ["overview", "payments"],
  support_officer: ["overview", "fraud", "applications", "manufacturers", "retailers"],
};

export function isStaffRole(value: string | null | undefined): value is StaffRole {
  return (STAFF_ROLE_IDS as readonly string[]).includes(value ?? "");
}

export function canOpen(role: StaffRole | null, area: Area): boolean {
  return role !== null && ROLE_AREAS[role].includes(area);
}

/** One line for the Role & permissions pop-up. */
export function roleSummary(role: StaffRole): string {
  return ROLE_AREAS[role].map((a) => AREA_LABEL[a]).join(", ");
}
