import { z } from "zod";

export const STAFF_ROLE_IDS = ["super_admin", "fraud_analyst", "onboarding_officer", "finance_officer", "support_officer"] as const;
/** Roles a person can be invited as. Super Admin is given later, through a request a second Super Admin approves. */
export const INVITE_ROLE_IDS = ["fraud_analyst", "onboarding_officer", "finance_officer", "support_officer"] as const;

const id = z.string().uuid("Choose a valid item");
const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`).default("");

export const inviteStaffSchema = z.object({
  name: z.string().trim().min(2, "Enter their full name").max(80, "That name is too long"),
  email: z.string().trim().toLowerCase().email("Enter a valid work e-mail").max(254),
  department: optionalText(80),
  role: z.enum(INVITE_ROLE_IDS, { message: "Choose a role" }),
});

export const staffIdSchema = z.object({ id });
export const suspendStaffSchema = z.object({ id, reason: optionalText(400) });
export const roleChangeSchema = z.object({ id, role: z.enum(STAFF_ROLE_IDS, { message: "Choose a role" }), reason: optionalText(400) });
export const decideRequestSchema = z.object({ id, approve: z.boolean(), note: optionalText(400) });
export const revokeSessionSchema = z.object({ userId: id, sessionId: id });

export const updateSettingsSchema = z.object({
  maxReminders: z.coerce.number().int("Use a whole number").min(1, "At least 1").max(20, "At most 20"),
  graceDays: z.coerce.number().int("Use a whole number").min(0, "Zero or more").max(90, "At most 90 days"),
});

export const proposeThresholdsSchema = z.object({
  scans: z.coerce.number().int("Use a whole number").min(2, "At least 2 scans").max(50, "At most 50 scans"),
  hours: z.coerce.number().int("Use a whole number").min(1, "At least 1 hour").max(168, "At most 168 hours"),
  locations: z.coerce.number().int("Use a whole number").min(2, "At least 2 locations").max(20, "At most 20 locations"),
  expired: z.coerce.number().int("Use a whole number").min(1, "At least 1 scan").max(50, "At most 50 scans"),
  reason: optionalText(400),
});

export const notificationPrefSchema = z.object({
  topic: z.enum(["fraud_alerts", "new_applications", "application_updates", "payment_alerts", "manufacturer_responses", "permission_requests", "security_alerts"]),
  enabled: z.boolean(),
});
