"use client";

import { useState } from "react";
import { invoiceCode, type InvoiceRow } from "@/lib/admin/billing-shared";
import { PaymentDetailsDialog, RecordTransferDialog } from "./invoice-dialogs";

/** "Record transfer" for an invoice still owed, "Payment details" for the rest. */
export function InvoiceRowAction({ row }: { row: InvoiceRow }) {
  const [dialog, setDialog] = useState(false);
  const owed = row.status === "overdue" || row.status === "pending";
  const solid = row.status === "overdue";

  return (
    <>
      <button
        type="button"
        onClick={() => setDialog(true)}
        className={`h-9 whitespace-nowrap rounded-lg px-4 text-sm font-medium ${solid ? "bg-retail text-white hover:bg-retail-dark" : "border border-line text-retail-dark hover:bg-pill"}`}
      >
        {owed ? "Record transfer" : "Payment details"}
      </button>
      {dialog && owed ? <RecordTransferDialog id={row.id} code={invoiceCode(row.invoiceNo)} businessName={row.businessName} balance={row.amount - row.amountPaid} onClose={() => setDialog(false)} /> : null}
      {dialog && !owed ? <PaymentDetailsDialog id={row.id} onClose={() => setDialog(false)} /> : null}
    </>
  );
}
