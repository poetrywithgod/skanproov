import { NextResponse, type NextRequest } from "next/server";
import { staffMay } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";

/** Opens or downloads an applicant's document. Only Super Admins can read the folder (storage policy). */
export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("path") ?? "";
  if (!path || path.length > 300 || path.includes("..") || path.startsWith("/")) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc("is_super_admin");
  if (!allowed) return new NextResponse("Not found", { status: 404 });
  if (!(await staffMay("applications"))) return new NextResponse("Not found", { status: 404 });

  const download = request.nextUrl.searchParams.get("download") === "1";
  const { data, error } = await supabase.storage.from("manufacturer-documents").createSignedUrl(path, 60, download ? { download: true } : undefined);
  if (error || !data) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
