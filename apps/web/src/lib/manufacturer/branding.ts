import { createClient } from "@/lib/supabase/server";

export async function getCompanyLogo(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_company_logo");
  if (error) console.error("Could not load the company logo", error.message);
  return (data as string | null) ?? null;
}

export async function getProductBranding(productId: string): Promise<{ logoPath: string | null; website: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_product_branding", { p_id: productId });
  if (error) console.error("Could not load the product branding", error.message);
  const row = ((data ?? []) as { logo_path: string | null; website: string | null }[])[0];
  return { logoPath: row?.logo_path ?? null, website: row?.website ?? null };
}
