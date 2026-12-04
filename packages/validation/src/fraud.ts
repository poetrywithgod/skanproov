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

export const FRAUD_CLASSIFICATIONS = ["confirmed_counterfeit", "product_leak", "suspicious", "false_alarm"] as const;
export const fraudClassificationSchema = z.enum(FRAUD_CLASSIFICATIONS);
export type FraudClassification = z.infer<typeof fraudClassificationSchema>;

export const addNoteSchema = z.object({
  caseId: z.uuid(),
  kind: z.enum(["observation", "evidence", "action"]),
  body: z.string().trim().min(1, "Write the note first").max(2000, "Keep the note under 2000 characters"),
});

/** "needs_more_data" keeps the case open instead of recording a conclusion. */
export const classifyCaseSchema = z.object({
  caseId: z.uuid(),
  classification: z.enum([...FRAUD_CLASSIFICATIONS, "needs_more_data"]),
  note: z.string().trim().max(1000, "Keep the note under 1000 characters").default(""),
});

export const escalateCaseSchema = z.object({
  caseId: z.uuid(),
  message: z.string().trim().min(3, "Explain what was found and why it looks counterfeit").max(1000, "Keep the explanation under 1000 characters"),
  includeScans: z.boolean().default(false),
  includeReports: z.boolean().default(false),
});

/** Working statuses staff can move a case to. Escalating needs a message for the manufacturer. */
export const setStatusSchema = z.object({
  caseId: z.uuid(),
  status: z.enum(["under_investigation", "awaiting_manufacturer", "needs_more_data"]),
  message: z.string().trim().max(1000, "Keep the message under 1000 characters").default(""),
});

export const closeCaseSchema = z.object({
  caseId: z.uuid(),
  classification: fraudClassificationSchema,
  summary: z.string().trim().min(3, "Write a short investigation summary").max(1000, "Keep the summary under 1000 characters"),
  resolution: z.string().trim().max(1000, "Keep the resolution notes under 1000 characters").default(""),
});
