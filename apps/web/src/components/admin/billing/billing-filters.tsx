"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { INVOICE_STATUS_LABEL, PERIODS, type InvoiceStatus } from "@/lib/admin/billing-shared";

const STATUSES: InvoiceStatus[] = ["overdue", "pending", "failed", "under_review", "paid"];

/** Status, plan and period. They live in the address, so a filtered list survives a refresh. */
export function BillingFilters({ plans }: { plans: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const go = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  const select = "h-11 rounded-xl border border-field-border bg-white px-3.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-retail";
  return (
    <div className="flex flex-wrap items-center gap-3">
      <select aria-label="Status" value={params.get("status") ?? ""} onChange={(event) => go("status", event.target.value)} className={select}>
        <option value="">All Status</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {INVOICE_STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <select aria-label="Plan" value={params.get("plan") ?? ""} onChange={(event) => go("plan", event.target.value)} className={select}>
        <option value="">All Plans</option>
        {plans.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
      <select aria-label="Period" value={params.get("period") ?? ""} onChange={(event) => go("period", event.target.value)} className={`${select} sm:ml-auto`}>
        {PERIODS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
    </div>
  );
}
