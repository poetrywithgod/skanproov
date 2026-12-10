"use server";

import { addNoteSchema, assignApplicationSchema, assignCaseSchema, classifyCaseSchema, closeCaseSchema, createInvoiceSchema, escalateCaseSchema, invoiceIdSchema, recordTransferSchema, reviewApplicationSchema, setStatusSchema, updateSeveritySchema } from "@skanproov/validation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toInvoiceDetail, type InvoiceDetail, type RawDetail } from "@/lib/admin/billing";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export type AdminActionResult = { ok: true } | { ok: false; message: string };

const FRIENDLY: Record<string, string> = {
  "case is resolved": "This case is already resolved.",
  "same severity": "The case already has that severity.",
  "reason required": "Say why the severity is changing.",
  "not a staff member": "Choose a member of staff.",
  "case not found": "We could not find that case.",
  "not allowed": "You do not have access to this.",
  "same classification": "The case is already classified that way.",
  "same status": "The case already has that status.",
  "message required": "Write the message for the manufacturer.",
  "summary required": "Write a short closing summary.",
  "classify first": "Classify the case before closing it.",
  "only pending": "Only an application waiting for review can be approved or sent a request.",
  "already decided": "This application has already been decided.",
  "application not found": "We could not find that application.",
  "message too long": "That message is too long.",
  "unknown invoice": "We could not find that invoice.",
  "unknown manufacturer": "Choose a manufacturer.",
  "unknown plan": "Choose a plan.",
  "already paid": "This invoice is already paid.",
  "more than the balance": "That is more than the balance still owed.",
  "invalid amount": "Enter the amount received.",
  "invalid date": "Choose a date that is not in the future.",
  "invalid due date": "Choose a due date within the next 120 days.",
  "nothing to invoice": "There is nothing to invoice.",
  "too many codes": "That is too many codes.",
};

function friendly(message: string): string {
  const key = Object.keys(FRIENDLY).find((k) => message.includes(k));
  return key ? (FRIENDLY[key] ?? "Something went wrong. Please try again.") : "Something went wrong. Please try again.";
}

function refresh(caseId: string) {
  revalidatePath(site.admin.fraud);
  revalidatePath(`${site.admin.fraud}/${caseId}`);
}

export async function assignCaseAction(input: unknown): Promise<AdminActionResult> {
  const parsed = assignCaseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: z.flattenError(parsed.error).fieldErrors.analystId?.[0] ?? "Choose who will investigate." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_fraud_case", { p_case: parsed.data.caseId, p_analyst: parsed.data.analystId });
  if (error) return { ok: false, message: friendly(error.message) };
  refresh(parsed.data.caseId);
  return { ok: true };
}

export async function updateSeverityAction(input: unknown): Promise<AdminActionResult> {
  const parsed = updateSeveritySchema.safeParse(input);
  if (!parsed.success) {
    const f = z.flattenError(parsed.error).fieldErrors;
    return { ok: false, message: f.reason?.[0] ?? f.severity?.[0] ?? "Check the details and try again." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_fraud_severity", { p_case: parsed.data.caseId, p_severity: parsed.data.severity, p_reason: parsed.data.reason });
  if (error) return { ok: false, message: friendly(error.message) };
  refresh(parsed.data.caseId);
  return { ok: true };
}

async function run(rpc: string, args: Record<string, unknown>, caseId: string): Promise<AdminActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(rpc, args);
  if (error) return { ok: false, message: friendly(error.message) };
  refresh(caseId);
  return { ok: true };
}

function firstError(error: z.ZodError): string {
  const f = z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
  return Object.values(f).flat()[0] ?? "Check the details and try again.";
}

export async function addNoteAction(input: unknown): Promise<AdminActionResult> {
  const p = addNoteSchema.safeParse(input);
  if (!p.success) return { ok: false, message: firstError(p.error) };
  return run("add_fraud_note", { p_case: p.data.caseId, p_kind: p.data.kind, p_body: p.data.body }, p.data.caseId);
}

export async function classifyCaseAction(input: unknown): Promise<AdminActionResult> {
  const p = classifyCaseSchema.safeParse(input);
  if (!p.success) return { ok: false, message: firstError(p.error) };
  return run("classify_fraud_case", { p_case: p.data.caseId, p_classification: p.data.classification, p_note: p.data.note }, p.data.caseId);
}

export async function setStatusAction(input: unknown): Promise<AdminActionResult> {
  const p = setStatusSchema.safeParse(input);
  if (!p.success) return { ok: false, message: firstError(p.error) };
  return run("set_fraud_status", { p_case: p.data.caseId, p_status: p.data.status, p_message: p.data.message }, p.data.caseId);
}

export async function escalateCaseAction(input: unknown): Promise<AdminActionResult> {
  const p = escalateCaseSchema.safeParse(input);
  if (!p.success) return { ok: false, message: firstError(p.error) };
  return run(
    "escalate_fraud_case",
    { p_case: p.data.caseId, p_message: p.data.message, p_scans: p.data.includeScans, p_reports: p.data.includeReports },
    p.data.caseId,
  );
}

export async function closeCaseAction(input: unknown): Promise<AdminActionResult> {
  const p = closeCaseSchema.safeParse(input);
  if (!p.success) return { ok: false, message: firstError(p.error) };
  return run(
    "close_fraud_case",
    { p_case: p.data.caseId, p_classification: p.data.classification, p_summary: p.data.summary, p_resolution: p.data.resolution },
    p.data.caseId,
  );
}

export async function assignApplicationAction(input: unknown): Promise<AdminActionResult> {
  const p = assignApplicationSchema.safeParse(input);
  if (!p.success) return { ok: false, message: firstError(p.error) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_assign_application", { p_kind: p.data.kind, p_id: p.data.id, p_reviewer: p.data.reviewerId });
  if (error) return { ok: false, message: friendly(error.message) };
  revalidatePath(site.admin.applications);
  return { ok: true };
}

export async function reviewApplicationAction(input: unknown): Promise<AdminActionResult> {
  const p = reviewApplicationSchema.safeParse(input);
  if (!p.success) return { ok: false, message: firstError(p.error) };
  const message = p.data.action === "request_info" && p.data.extra ? `${p.data.message}\n\n${p.data.extra}` : p.data.message;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_review_application", { p_kind: p.data.kind, p_id: p.data.id, p_action: p.data.action, p_message: message });
  if (error) return { ok: false, message: friendly(error.message) };
  revalidatePath(site.admin.applications);
  return { ok: true };
}

// ---------------------------------------------------------------- payment & invoices

function refreshBilling(id?: string) {
  revalidatePath(site.admin.payments);
  if (id) revalidatePath(`${site.admin.payments}/${id}`);
}

export async function createInvoiceAction(input: unknown): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const p = createInvoiceSchema.safeParse(input);
  if (!p.success) return { ok: false, message: firstError(p.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_create_invoice", { p_manufacturer: p.data.manufacturerId, p_plan: p.data.planId, p_extra_codes: p.data.extraCodes, p_due_on: p.data.dueOn });
  if (error || typeof data !== "string") return { ok: false, message: friendly(error?.message ?? "") };
  refreshBilling();
  return { ok: true, id: data };
}

export async function recordTransferAction(input: unknown): Promise<AdminActionResult> {
  const p = recordTransferSchema.safeParse(input);
  if (!p.success) return { ok: false, message: firstError(p.error) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_record_transfer", { p_id: p.data.id, p_amount: p.data.amount, p_reference: p.data.reference || null, p_received_on: p.data.receivedOn });
  if (error) return { ok: false, message: friendly(error.message) };
  refreshBilling(p.data.id);
  return { ok: true };
}

export async function sendInvoiceAction(input: unknown): Promise<AdminActionResult> {
  const p = invoiceIdSchema.safeParse(input);
  if (!p.success) return { ok: false, message: "We could not find that invoice." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_send_invoice", { p_id: p.data.id });
  if (error) return { ok: false, message: friendly(error.message) };
  refreshBilling(p.data.id);
  return { ok: true };
}

export async function sendReminderAction(input: unknown): Promise<AdminActionResult> {
  const p = invoiceIdSchema.safeParse(input);
  if (!p.success) return { ok: false, message: "We could not find that invoice." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_send_reminder", { p_id: p.data.id });
  if (error) return { ok: false, message: friendly(error.message) };
  refreshBilling(p.data.id);
  return { ok: true };
}

/** What the Payment details pop-up shows for one invoice. */
export async function paymentDetailsAction(input: unknown): Promise<{ ok: true; detail: InvoiceDetail } | { ok: false; message: string }> {
  const p = invoiceIdSchema.safeParse(input);
  if (!p.success) return { ok: false, message: "We could not find that invoice." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_invoice_detail", { p_id: p.data.id });
  if (error || !data) return { ok: false, message: friendly(error?.message ?? "unknown invoice") };
  return { ok: true, detail: toInvoiceDetail(data as RawDetail) };
}
