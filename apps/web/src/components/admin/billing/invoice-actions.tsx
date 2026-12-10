"use client";

import { useState } from "react";
import { invoiceCode, type InvoiceDetail } from "@/lib/admin/billing-shared";
import { RecordTransferDialog, SendInvoiceDialog, SendReminderDialog } from "./invoice-dialogs";

/** The buttons at the top of an invoice page. */
export function InvoiceActions({ invoice }: { invoice: InvoiceDetail }) {
  const [dialog, setDialog] = useState<"send" | "transfer" | "reminder" | null>(null);
  const code = invoiceCode(invoice.invoiceNo);
  const owed = invoice.status !== "paid";
  const outline = "inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-medium text-retail-dark hover:bg-pill";

  return (
    <div className="flex flex-wrap gap-3">
      <a href={`/admin/payments/${invoice.id}/download`} className={outline}>
        Download
      </a>
      {owed ? (
        <button type="button" onClick={() => setDialog("reminder")} className={outline}>
          Send reminder
        </button>
      ) : null}
      <button type="button" onClick={() => setDialog("send")} className={outline}>
        Send invoice
      </button>
      {owed ? (
        <button type="button" onClick={() => setDialog("transfer")} className="inline-flex h-11 items-center rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark">
          Record transfer
        </button>
      ) : null}
      {dialog === "send" ? <SendInvoiceDialog id={invoice.id} code={code} businessName={invoice.businessName} onClose={() => setDialog(null)} /> : null}
      {dialog === "reminder" ? <SendReminderDialog id={invoice.id} code={code} businessName={invoice.businessName} onClose={() => setDialog(null)} /> : null}
      {dialog === "transfer" ? <RecordTransferDialog id={invoice.id} code={code} businessName={invoice.businessName} balance={invoice.amount - invoice.amountPaid} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
