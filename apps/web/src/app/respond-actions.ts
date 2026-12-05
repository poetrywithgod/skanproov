"use server";

import { informationResponseSchema } from "@skanproov/validation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type RespondResult = { ok: true } | { ok: false; message: string };

/** The applicant's answer to staff's request for more information. The application returns to review. */
export async function respondToInformationRequestAction(input: unknown): Promise<RespondResult> {
  const parsed = informationResponseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: z.flattenError(parsed.error).fieldErrors.response?.[0] ?? "Write your answer." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_information_request", { p_response: parsed.data.response });
  if (error) return { ok: false, message: error.message.includes("nothing to respond") ? "There is nothing waiting for your answer." : "Something went wrong. Please try again." };
  return { ok: true };
}
