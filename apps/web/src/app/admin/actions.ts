"use server";

import { assignCaseSchema, updateSeveritySchema } from "@skanproov/validation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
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
