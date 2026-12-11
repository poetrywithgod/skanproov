import type { StaffRole } from "./access";

export const STAFF_PAGE_SIZE = 8;

export type StaffStatus = "active" | "suspended" | "pending_invitation";

export type StaffRow = {
  kind: "member" | "invitation";
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  status: StaffStatus;
  mfa: boolean;
  lastLogin: string | null;
  isMe: boolean;
};

export type StaffSummary = { active: number; pendingInvitations: number; suspended: number; permissionRequests: number; topAdmins: number };

export type StaffSession = { id: string; userAgent: string | null; createdAt: string; updatedAt: string };
export type StaffActivity = { at: string; text: string; tone: "green" | "amber" | "blue" | "grey" };

export type StaffDetail = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  department: string | null;
  status: "active" | "suspended";
  suspendedReason: string | null;
  mfa: boolean;
  addedAt: string;
  lastLogin: string | null;
  isMe: boolean;
  pendingRequest: { id: string; role: StaffRole; reason: string | null; createdAt: string } | null;
  sessions: StaffSession[];
  activity: StaffActivity[];
};

export type ChangeRequest = {
  id: string;
  kind: "role_change" | "fraud_thresholds";
  targetUser: string | null;
  targetName: string;
  payload: Record<string, string | number>;
  reason: string | null;
  requestedBy: string | null;
  requestedByName: string;
  createdAt: string;
};

export type PlatformSettings = {
  maxReminders: number;
  graceDays: number;
  reminderIntervalDays: number;
  reviewDays: number;
  duplicateScans: number;
  duplicateHours: number;
  locations: number;
  expiredScans: number;
  pendingThresholds: { id: string; requestedBy: string | null; createdAt: string; scans: number; hours: number; locations: number; expired: number } | null;
};

export const NOTIFICATION_TOPICS = [
  { id: "fraud_alerts", label: "Fraud alerts" },
  { id: "new_applications", label: "New applications" },
  { id: "application_updates", label: "Application updates" },
  { id: "payment_alerts", label: "Payment alerts" },
  { id: "manufacturer_responses", label: "Manufacturer responses" },
  { id: "permission_requests", label: "Permission approval requests" },
  { id: "security_alerts", label: "Security alerts" },
] as const;
export type NotificationTopic = (typeof NOTIFICATION_TOPICS)[number]["id"];

export function initialsOf(name: string): string {
  const parts = name.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

/** "MacBook Pro · Chrome"-style label from a browser's user-agent text. */
export function deviceLabel(userAgent: string | null): { name: string; mobile: boolean } {
  const ua = userAgent ?? "";
  const mobile = /iPhone|Android|iPad|Mobile/i.test(ua);
  const os = /iPhone/i.test(ua) ? "iPhone" : /iPad/i.test(ua) ? "iPad" : /Android/i.test(ua) ? "Android" : /Mac OS X|Macintosh/i.test(ua) ? "Mac" : /Windows/i.test(ua) ? "Windows PC" : /Linux/i.test(ua) ? "Linux" : "Unknown device";
  const browser = /Edg\//i.test(ua) ? "Edge" : /OPR\/|Opera/i.test(ua) ? "Opera" : /Chrome\//i.test(ua) && !/Chromium/i.test(ua) ? "Chrome" : /Firefox\//i.test(ua) ? "Firefox" : /Safari\//i.test(ua) ? "Safari" : "Browser";
  return { name: `${os} · ${browser}`, mobile };
}

/** "Today, 09:15", "27 Oct, 16:40" or "Never". */
export function lastLoginLabel(iso: string | null, now = new Date()): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  const day = (x: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Africa/Lagos" }).format(x);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(d);
  if (day(d) === day(now)) return `Today, ${time}`;
  const dm = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }).format(d);
  return `${dm}, ${time}`;
}
