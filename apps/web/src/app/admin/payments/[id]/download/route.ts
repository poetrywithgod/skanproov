import { NextResponse } from "next/server";
import { getInvoiceDetail, invoiceCode, longDay, naira } from "@/lib/admin/billing";
import { staffMay } from "@/lib/admin/staff";
import { createClient } from "@/lib/supabase/server";

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** A printable copy of one invoice, as an HTML file (open it and print or save as PDF). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc("is_super_admin");
  if (!allowed || !/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Not found", { status: 404 });
  if (!(await staffMay("payments"))) return new NextResponse("Not found", { status: 404 });
  const invoice = await getInvoiceDetail(id);
  if (!invoice) return new NextResponse("Not found", { status: 404 });

  const code = invoiceCode(invoice.invoiceNo);
  const rows = invoice.lineItems
    .map((l) => `<tr><td>${esc(l.label)}${l.detail ? ` <span class="m">· ${esc(l.detail)}</span>` : ""}</td><td class="r">${esc(naira(l.amount))}</td></tr>`)
    .join("");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(code)}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:15px/1.5 system-ui,sans-serif;color:#13261b;max-width:680px;margin:40px auto;padding:0 20px}h1{font-size:22px;margin:0}.m{color:#5b6b61}table{width:100%;border-collapse:collapse;margin:24px 0}td{padding:10px 0;border-bottom:1px solid #e3e9e5}.r{text-align:right}.t td{font-weight:700;border-bottom:0}dl{display:grid;grid-template-columns:160px 1fr;gap:6px 16px}dt{color:#5b6b61}dd{margin:0}</style></head><body>
<h1>SKANPROOV invoice ${esc(code)}</h1><p class="m">${esc(invoice.businessName)}</p>
<dl><dt>Plan</dt><dd>${esc(invoice.planName)}</dd><dt>Issued</dt><dd>${esc(longDay(invoice.issuedOn))}</dd><dt>Due</dt><dd>${esc(longDay(invoice.dueOn))}</dd><dt>Paid so far</dt><dd>${esc(naira(invoice.amountPaid))}</dd><dt>Balance</dt><dd>${esc(naira(invoice.amount - invoice.amountPaid))}</dd></dl>
<table>${rows}<tr class="t"><td>Total</td><td class="r">${esc(naira(invoice.amount))}</td></tr></table></body></html>`;
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Content-Disposition": `attachment; filename="${code}.html"`, "Cache-Control": "no-store" },
  });
}
