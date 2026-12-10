"use client";

import { useState } from "react";
import type { BillingPlan } from "@/lib/admin/billing-shared";
import { NewInvoiceDialog } from "./invoice-dialogs";

export function NewInvoiceButton({ manufacturers, plans }: { manufacturers: { id: string; name: string }[]; plans: BillingPlan[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-5 text-sm font-medium text-retail-dark hover:bg-pill">
        New invoice
      </button>
      {open ? <NewInvoiceDialog manufacturers={manufacturers} plans={plans} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
