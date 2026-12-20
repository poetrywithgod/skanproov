import { NextResponse, type NextRequest } from "next/server";
import { eventLabel, getAuditLog, isAuditSource, sourceLabel } from "@/lib/admin/audit";
import { staffMay } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";

function cell(value: string): string {
  // A leading = + - @ can run as a formula when the file is opened in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** The current list (same filters) as a CSV file, up to 5,000 entries. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc("is_top_admin");
  if (!allowed) return new NextResponse("Not found", { status: 404 });
  if (!(await staffMay("audit"))) return new NextResponse("Not found", { status: 404 });

  const sp = request.nextUrl.searchParams;
  const rawSource = sp.get("source") ?? "";
  const query = {
    source: isAuditSource(rawSource) ? rawSource : "",
    q: (sp.get("q") ?? "").trim().slice(0, 80),
    period: sp.get("period") ?? "",
  };

  const lines = [
    ["When (Nigerian time)", "Area", "What happened", "Details", "Regarding", "By"]
      .map(cell)
      .join(","),
  ];
  for (let page = 1; page <= 25; page++) {
    const { rows, total } = await getAuditLog({ ...query, page, pageSize: 200 });
    for (const r of rows) {
      const when = new Intl.DateTimeFormat("sv-SE", {
        dateStyle: "short",
        timeStyle: "medium",
        timeZone: "Africa/Lagos",
      }).format(new Date(r.happenedAt));
      lines.push(
        [when, sourceLabel(r.source), eventLabel(r.source, r.event), r.body, r.subject, r.actorName]
          .map(cell)
          .join(","),
      );
    }
    if (page * 200 >= total || rows.length === 0) break;
  }
  return new NextResponse(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="audit-logs.csv"',
      "Cache-Control": "no-store",
    },
  });
}
