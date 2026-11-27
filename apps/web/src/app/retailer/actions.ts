"use server";

import { retailerApplicationSchema, retailerProfileSchema } from "@skanproov/validation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isLgaOfState } from "@/lib/nigeria-lgas";
import { createClient } from "@/lib/supabase/server";

export type ApplicationResult =
  | { ok: true }
  | {
      ok: false;
      message?: string;
      fields?: Partial<
        Record<
          "business" | "rcNumber" | "storeType" | "contactName" | "address" | "state" | "lga",
          string
        >
      >;
    };

/**
 * Saves the business details from the sign-up and registers the first branch. The branch waits
 * for SKANPROOV to review it before it can receive cartons.
 */
export async function submitApplicationAction(input: unknown): Promise<ApplicationResult> {
  const parsed = retailerApplicationSchema.safeParse(input);
  if (!parsed.success) {
    const f = z.flattenError(parsed.error).fieldErrors;
    return {
      ok: false,
      fields: {
        business: f.business?.[0],
        rcNumber: f.rcNumber?.[0],
        storeType: f.storeType?.[0],
        contactName: f.contactName?.[0],
        address: f.address?.[0],
        state: f.state?.[0],
        lga: f.lga?.[0],
      },
    };
  }
  const d = parsed.data;
  if (!isLgaOfState(d.state, d.lga)) {
    return { ok: false, fields: { lga: "Choose a local government area in that state" } };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_retailer_application", {
    p_business: d.business,
    p_rc: d.rcNumber,
    p_store_type: d.storeType,
    p_contact: d.contactName,
    p_address: d.address,
    p_state: d.state,
    p_lga: d.lga,
  });
  if (error) {
    if (/already a retailer/i.test(error.message)) return { ok: true };
    console.error("submit_retailer_application failed", error.message);
    return { ok: false, message: "We couldn't submit your application. Please try again." };
  }
  revalidatePath("/retailer", "layout");
  return { ok: true };
}

async function setConnection(manufacturerId: string, connect: boolean) {
  if (!z.uuid().safeParse(manufacturerId).success) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc(connect ? "connect_manufacturer" : "disconnect_manufacturer", {
    p_manufacturer: manufacturerId,
  });
  if (error) console.error("Connection change failed", error.message);
  revalidatePath("/retailer", "layout");
}

export async function connectManufacturerAction(formData: FormData) {
  await setConnection(String(formData.get("manufacturerId") ?? ""), true);
}

export async function disconnectManufacturerAction(formData: FormData) {
  await setConnection(String(formData.get("manufacturerId") ?? ""), false);
}

export async function markReceivedAction(formData: FormData) {
  const scanId = String(formData.get("scanId") ?? "");
  if (!z.uuid().safeParse(scanId).success) return;
  const supabase = await createClient();
  const { error } = await supabase.rpc("retailer_receive_carton", { p_scan: scanId });
  if (error) console.error("Could not mark received", error.message);
  revalidatePath("/retailer", "layout");
}

export type ProfileChangeResult =
  | { ok: true }
  | { ok: false; message?: string; fields?: Partial<Record<"business" | "storeType" | "rcNumber", string>> };

/** Sends new business details to be checked. Nothing changes on the shop until a Super Admin approves. */
export async function requestProfileChangeAction(input: unknown): Promise<ProfileChangeResult> {
  const parsed = retailerProfileSchema.safeParse(input);
  if (!parsed.success) {
    const f = z.flattenError(parsed.error).fieldErrors;
    return { ok: false, fields: { business: f.business?.[0], storeType: f.storeType?.[0], rcNumber: f.rcNumber?.[0] } };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_retailer_profile_change", {
    p_business: parsed.data.business,
    p_store_type: parsed.data.storeType,
    p_rc: parsed.data.rcNumber ?? "",
  });
  if (error) {
    console.error("request_retailer_profile_change failed", error.message);
    return { ok: false, message: "We couldn't send your changes. Please try again." };
  }
  revalidatePath("/retailer", "layout");
  return { ok: true };
}

/** Marks everything up to now as read. */
export async function markNotificationsReadAction() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_retailer_notifications_read");
  if (error) console.error("mark_retailer_notifications_read failed", error.message);
  revalidatePath("/retailer", "layout");
}
