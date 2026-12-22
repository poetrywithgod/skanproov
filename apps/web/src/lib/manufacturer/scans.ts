import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export interface BatchScanCount {
  total: number;
  scanned: number;
  /** Codes that someone else scanned again after the first scan. */
  repeated: number;
}

export interface BatchScan {
  id: string;
  scannedAt: string;
  result: string;
  lat: number | null;
  lng: number | null;
}

/** Scanned codes per batch of the signed-in person's manufacturer; pass an id for just one. */
export const getBatchScanCounts = cache(async (batchId?: string): Promise<Map<string, BatchScanCount>> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_batch_scan_counts", { p_batch: batchId ?? null });
  if (error) console.error("Could not load the scan counts", error.message);
  const rows = (data ?? []) as { batch_id: string; total: number; scanned: number; repeated: number }[];
  return new Map(rows.map((r) => [r.batch_id, { total: Number(r.total), scanned: Number(r.scanned), repeated: Number(r.repeated) }]));
});

/** The latest scans of one batch, newest first. No shopper is identified. */
export const getBatchScans = cache(async (batchId: string): Promise<BatchScan[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_batch_scans", { p_batch: batchId, p_limit: 100 });
  if (error) console.error("Could not load the batch scans", error.message);
  const rows = (data ?? []) as { id: string; scanned_at: string; result: string; lat: number | string | null; lng: number | string | null }[];
  return rows.map((r) => ({
    id: r.id,
    scannedAt: r.scanned_at,
    result: r.result,
    lat: r.lat === null ? null : Number(r.lat),
    lng: r.lng === null ? null : Number(r.lng),
  }));
});
