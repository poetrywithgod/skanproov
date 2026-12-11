import { NextResponse, type NextRequest } from "next/server";
import { caseCode, FRAUD_TABS, getFraudCases, SEVERITY_LABEL, STATUS_LABEL, type FraudTab } from "@/lib/admin/fraud";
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
  if (!(await staffMay("fraud"))) return new NextResponse("Not found", { status: 404 });

  const sp = request.nextUrl.searchParams;
  const tab = (FRAUD_TABS.some((t) => t.id === sp.get("tab")) ? sp.get("tab") : "open") as FraudTab;
  const { rows } = await getFraudCases({ tab, search: (sp.get("q") ?? "").slice(0, 80), severity: sp.get("severity") ?? "", status: sp.get("status") ?? "", page: 1, pageSize: 50 });

  const lines = [["Case", "Product", "Batch", "Manufacturer", "Severity", "Status", "Analyst", "Reported", "Scans"].map(cell).join(",")];
  for (const r of rows) {
    lines.push(
      [caseCode(r.caseNo), r.productName, r.batchNumber, r.manufacturerName, SEVERITY_LABEL[r.severity], STATUS_LABEL[r.status], r.analystName ?? "Unassigned", r.openedAt.slice(0, 10), String(r.scanCount)].map(cell).join(","),
    );
  }
  return new NextResponse(`﻿${lines.join("\r\n")}\r\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="fraud-cases-${tab}.csv"`, "Cache-Control": "no-store" },
  });
}
