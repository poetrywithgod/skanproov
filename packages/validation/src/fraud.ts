import { z } from "zod";

export const FRAUD_SEVERITIES = ["critical", "high", "medium", "low"] as const;
export const fraudSeveritySchema = z.enum(FRAUD_SEVERITIES);
export type FraudSeverity = z.infer<typeof fraudSeveritySchema>;

export const FRAUD_STATUSES = ["open", "under_investigation", "awaiting_manufacturer", "needs_more_data", "resolved"] as const;
export const fraudStatusSchema = z.enum(FRAUD_STATUSES);
export type FraudStatus = z.infer<typeof fraudStatusSchema>;

/** Change the severity of a case. The reason is kept with the case, so it is required. */
export const updateSeveritySchema = z.object({
  caseId: z.uuid(),
  severity: fraudSeveritySchema,
  reason: z.string().trim().min(3, "Say why the severity is changing").max(500, "Keep the reason under 500 characters"),
});
export type UpdateSeverityInput = z.infer<typeof updateSeveritySchema>;

export const assignCaseSchema = z.object({
  caseId: z.uuid(),
  analystId: z.uuid("Choose who will investigate"),
});
export type AssignCaseInput = z.infer<typeof assignCaseSchema>;
