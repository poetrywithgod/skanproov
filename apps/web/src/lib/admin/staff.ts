import { redirect } from "next/navigation";
import { cache } from "react";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { canOpen, isStaffRole, type Area, type StaffRole } from "./access";
import { STAFF_PAGE_SIZE, type ChangeRequest, type NotificationTopic, type PlatformSettings, type StaffDetail, type StaffRow, type StaffSummary } from "./staff-shared";

export * from "./staff-shared";

/** The signed-in staff member's role, or null when their access is suspended. */
export const getMyRole = cache(async (): Promise<StaffRole | null> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_staff_role");
  return isStaffRole(data as string | null) ? (data as StaffRole) : null;
});

/** For route handlers: may the signed-in staff member open this part of the console? */
export async function staffMay(area: Area): Promise<boolean> {
  return canOpen(await getMyRole(), area);
}

/** Sends staff whose role does not include this screen back to the Overview. */
export async function requireArea(area: Area): Promise<StaffRole> {
  const role = await getMyRole();
  if (!role) redirect(site.admin.home);
  if (!canOpen(role, area)) redirect(site.admin.home);
  return role;
}

export const getStaffSummary = cache(async (): Promise<StaffSummary> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_staff_summary");
  if (error) console.error("Could not load the staff summary", error.message);
  const d = (data ?? {}) as Record<string, number | undefined>;
  return { active: Number(d.active ?? 0), pendingInvitations: Number(d.pending_invitations ?? 0), suspended: Number(d.suspended ?? 0), permissionRequests: Number(d.permission_requests ?? 0), topAdmins: Number(d.top_admins ?? 0) };
});

export async function getStaffList(page: number): Promise<{ rows: StaffRow[]; total: number }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_staff", { p_limit: STAFF_PAGE_SIZE, p_offset: (page - 1) * STAFF_PAGE_SIZE });
  if (error) console.error("Could not load the staff list", error.message);
  const rows = (data ?? []) as { kind: string; id: string; full_name: string; email: string; role: string; status: string; mfa: boolean; last_login: string | null; is_me: boolean; total: number }[];
  return {
    rows: rows.map((r) => ({
      kind: r.kind === "invitation" ? "invitation" : "member",
      id: r.id,
      name: r.full_name,
      email: r.email,
      role: (isStaffRole(r.role) ? r.role : "support_officer") as StaffRole,
      status: r.status as StaffRow["status"],
      mfa: r.mfa,
      lastLogin: r.last_login,
      isMe: r.is_me,
    })),
    total: Number(rows[0]?.total ?? 0),
  };
}

type RawStaffDetail = {
  id: string; full_name: string; email: string; role: string; department: string | null; status: "active" | "suspended"; suspended_reason: string | null;
  mfa: boolean; added_at: string; last_login: string | null; is_me: boolean;
  pending_request: { id: string; role: string; reason: string | null; created_at: string } | null;
  sessions: { id: string; user_agent: string | null; created_at: string; updated_at: string }[];
  activity: { at: string; text: string; tone: "green" | "amber" | "blue" | "grey" }[];
};

export async function getStaffDetail(id: string): Promise<StaffDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_staff_detail", { p_id: id });
  if (error) console.error("Could not load the staff member", error.message);
  const d = data as RawStaffDetail | null;
  if (!d) return null;
  return {
    id: d.id,
    name: d.full_name,
    email: d.email,
    role: (isStaffRole(d.role) ? d.role : "support_officer") as StaffRole,
    department: d.department,
    status: d.status,
    suspendedReason: d.suspended_reason,
    mfa: d.mfa,
    addedAt: d.added_at,
    lastLogin: d.last_login,
    isMe: d.is_me,
    pendingRequest: d.pending_request ? { id: d.pending_request.id, role: (isStaffRole(d.pending_request.role) ? d.pending_request.role : "support_officer") as StaffRole, reason: d.pending_request.reason, createdAt: d.pending_request.created_at } : null,
    sessions: d.sessions.map((s) => ({ id: s.id, userAgent: s.user_agent, createdAt: s.created_at, updatedAt: s.updated_at })),
    activity: d.activity,
  };
}

export async function getChangeRequests(): Promise<ChangeRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_change_requests");
  if (error) console.error("Could not load the requests", error.message);
  return ((data ?? []) as { id: string; kind: string; target_user: string | null; target_name: string; payload: Record<string, string | number>; reason: string | null; requested_by: string | null; requested_by_name: string; created_at: string }[]).map((r) => ({
    id: r.id,
    kind: r.kind === "fraud_thresholds" ? "fraud_thresholds" : "role_change",
    targetUser: r.target_user,
    targetName: r.target_name,
    payload: r.payload,
    reason: r.reason,
    requestedBy: r.requested_by,
    requestedByName: r.requested_by_name,
    createdAt: r.created_at,
  }));
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_settings");
  if (error) console.error("Could not load the settings", error.message);
  const d = (data ?? {}) as { values?: Record<string, number>; pending_fraud_request?: { id: string; payload: Record<string, number>; requested_by: string | null; created_at: string } | null };
  const v = d.values ?? {};
  const p = d.pending_fraud_request;
  return {
    maxReminders: v.max_reminders ?? 3,
    graceDays: v.grace_days ?? 14,
    reminderIntervalDays: v.reminder_interval_days ?? 7,
    reviewDays: v.application_review_days ?? 5,
    duplicateScans: v.fraud_duplicate_scans ?? 3,
    duplicateHours: v.fraud_duplicate_hours ?? 24,
    locations: v.fraud_locations ?? 3,
    expiredScans: v.fraud_expired_scans ?? 6,
    pendingThresholds: p ? { id: p.id, requestedBy: p.requested_by, createdAt: p.created_at, scans: Number(p.payload.fraud_duplicate_scans), hours: Number(p.payload.fraud_duplicate_hours), locations: Number(p.payload.fraud_locations), expired: Number(p.payload.fraud_expired_scans) } : null,
  };
}

export async function getNotificationPrefs(): Promise<Partial<Record<NotificationTopic, boolean>>> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_notification_prefs");
  return (data ?? {}) as Partial<Record<NotificationTopic, boolean>>;
}
