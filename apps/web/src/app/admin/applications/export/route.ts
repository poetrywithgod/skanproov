import { NextResponse, type NextRequest } from "next/server";
import { APPLICATION_TABS, applicationCode, APP_STATUS_LABEL, getApplications, KIND_LABEL, type ApplicationTab } from "@/lib/admin/applications";
import { staffMay } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";

function cell(value: string): string {
  // A leading = + - @ can run as a formula when the file is opened in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** The current list (same tab and filters) as a CSV file. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc("is_super_admin");
  if (!allowed) return new NextResponse("Not found", { status: 404 });
  if (!(await staffMay("applications"))) return new NextResponse("Not found", { status: 404 });

  const sp = request.nextUrl.searchParams;
  const tab = (APPLICATION_TABS.some((t) => t.id === sp.get("tab")) ? sp.get("tab") : "open") as ApplicationTab;
  const { rows } = await getApplications({ tab, search: (sp.get("q") ?? "").slice(0, 80), kind: sp.get("kind") ?? "", reviewer: sp.get("reviewer") ?? "", page: 1, pageSize: 1000 });

  const lines = [["Application", "Business", "Type", "Submitted", "Status", "Reviewer"].map(cell).join(",")];
  for (const r of rows) {
    lines.push(
      [applicationCode(r.appNo), r.name, KIND_LABEL[r.kind], r.submittedAt.slice(0, 10), APP_STATUS_LABEL[r.status], r.reviewerName ?? "Unassigned"].map(cell).join(","),
    );
  }
  return new NextResponse(`﻿${lines.join("\r\n")}\r\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="applications-${tab}.csv"`, "Cache-Control": "no-store" },
  });
}
