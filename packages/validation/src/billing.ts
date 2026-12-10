import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");

/** A new invoice for a manufacturer: the plan, plus optional overage for codes above the plan. */
export const createInvoiceSchema = z.object({
  manufacturerId: z.uuid("Choose a manufacturer"),
  planId: z.uuid("Choose a plan"),
  extraCodes: z.coerce.number().int("Use a whole number of codes").min(0, "Use zero or more codes").max(10_000_000, "That is too many codes").default(0),
  dueOn: day,
});
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

/** Staff record that a bank transfer arrived. */
export const recordTransferSchema = z.object({
  id: z.uuid(),
  amount: z.coerce.number().positive("Enter the amount received").max(1_000_000_000, "That amount is too large"),
  reference: z.string().trim().max(80, "Keep the reference under 80 characters").default(""),
  receivedOn: day,
});
export type RecordTransferInput = z.infer<typeof recordTransferSchema>;

export const invoiceIdSchema = z.object({ id: z.uuid() });
