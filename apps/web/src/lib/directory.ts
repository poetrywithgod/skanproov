import { createClient } from "@/lib/supabase/server";

export const DIRECTORY_PAGE_SIZE = 20;

export interface ManufacturerRow {
  id: string;
  name: string;
  rc_number: string | null;
  state: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  verified: boolean;
  products: number;
  batches: number;
  retailers: number;
  joined_at: string;
}

export interface RetailerRow {
  id: string;
  name: string;
  store_type: string | null;
  rc_number: string | null;
  state: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  status: "pending" | "awaiting_information" | "approved" | "rejected";
  branches: number;
  approved_branches: number;
  manufacturers: number;
  joined_at: string;
}

export interface ConnectedRetailer {
  id: string;
  name: string;
  store_type: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  branches: { name: string; address: string; city: string; state: string | null }[];
  cartons_received: number;
  connected_at: string;
}

async function list<T>(fn: "admin_list_manufacturers" | "admin_list_retailers" | "my_retailers", search: string, page: number) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, {
    p_search: search,
    p_limit: DIRECTORY_PAGE_SIZE,
    p_offset: (page - 1) * DIRECTORY_PAGE_SIZE,
  });
  if (error) console.error(`Could not load ${fn}`, error.message);
  const rows = (data ?? []) as (T & { total: number })[];
  return { rows: rows as T[], total: Number(rows[0]?.total ?? 0), failed: Boolean(error) };
}

export const getAllManufacturers = (search: string, page: number) => list<ManufacturerRow>("admin_list_manufacturers", search, page);
export const getAllRetailers = (search: string, page: number) => list<RetailerRow>("admin_list_retailers", search, page);
export const getMyRetailers = (search: string, page: number) => list<ConnectedRetailer>("my_retailers", search, page);

/** Reads ?q= and ?page= safely. */
export function directoryQuery(sp: { q?: string; page?: string }) {
  return { search: (sp.q ?? "").slice(0, 80), page: Math.min(1000, Math.max(1, Math.floor(Number(sp.page)) || 1)) };
}
