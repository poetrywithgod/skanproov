import { NextResponse, type NextRequest } from "next/server";
import { getInvoices, INVOICE_STATUS_LABEL, invoiceCode } from "@/lib/admin/billing";
import { staffMay } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";

function cell(value: string): string {
  // A leading = + - @ can run as a formula when the file is opened in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** The current list (same filters) as a CSV file, up to 50 invoices a page. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc("is_super_admin");
  if (!allowed) return new NextResponse("Not found", { status: 404 });
  if (!(await staffMay("payments"))) return new NextResponse("Not found", { status: 404 });

  const sp = request.nextUrl.searchParams;
  const query = { status: sp.get("status") ?? "", plan: (sp.get("plan") ?? "").slice(0, 40), period: sp.get("period") ?? "" };

  const lines = [["Invoice", "Business", "Plan", "Amount (NGN)", "Paid (NGN)", "Issued", "Due", "Status"].map(cell).join(",")];
  for (let page = 1; page <= 40; page++) {
    const { rows, total } = await getInvoices({ ...query, page, pageSize: 50 });
    for (const r of rows) {
      lines.push([invoiceCode(r.invoiceNo), r.businessName, r.planName, String(r.amount), String(r.amountPaid), r.issuedOn, r.dueOn, INVOICE_STATUS_LABEL[r.status]].map(cell).join(","));
    }
    if (page * 50 >= total || rows.length === 0) break;
  }
  return new NextResponse(`﻿${lines.join("\r\n")}\r\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="invoices.csv"', "Cache-Control": "no-store" },
  });
}
