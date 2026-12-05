import { z } from "zod";

export const applicationKindSchema = z.enum(["manufacturer", "retailer"]);
export type ApplicationKind = z.infer<typeof applicationKindSchema>;

export const APPLICATION_STATUSES = ["pending", "awaiting_information", "approved", "rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const assignApplicationSchema = z.object({
  kind: applicationKindSchema,
  id: z.uuid(),
  reviewerId: z.uuid("Choose who will review this application"),
});

/**
 * Approve, ask the applicant for more information, or reject.
 * For a request, `message` is the missing information and `extra` an optional note to the applicant.
 */
export const reviewApplicationSchema = z
  .object({
    kind: applicationKindSchema,
    id: z.uuid(),
    action: z.enum(["approve", "request_info", "reject"]),
    message: z.string().trim().max(900, "Keep this under 900 characters").default(""),
    extra: z.string().trim().max(600, "Keep the message under 600 characters").default(""),
  })
  .refine((v) => v.action === "approve" || v.message.length >= 3, {
    path: ["message"],
    message: "Write what is missing or the reason",
  });
export type ReviewApplicationInput = z.infer<typeof reviewApplicationSchema>;

/** The applicant's answer to an information request. */
export const informationResponseSchema = z.object({
  response: z.string().trim().min(3, "Write your answer").max(1500, "Keep your answer under 1500 characters"),
});
