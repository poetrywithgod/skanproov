"use client";

import { FRAUD_SEVERITIES, FRAUD_STATUSES } from "@skanproov/validation";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { SEVERITY_LABEL, STATUS_LABEL } from "@/lib/admin/fraud-shared";

/** Search and the two filters. They live in the address, so a filtered list can be shared and survives a refresh. */
export function FraudFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");

  const go = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete("page");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  const select = "h-11 rounded-xl border border-field-border bg-white px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-retail";

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          go({ q: search.trim() });
        }}
        className="flex-1"
      >
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onBlur={() => search.trim() !== (params.get("q") ?? "") && go({ q: search.trim() })}
          placeholder="Search by case, product, batch or manufacturer"
          aria-label="Search cases"
          className="h-11 w-full rounded-xl border border-field-border bg-white px-4 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail"
        />
      </form>
      <select aria-label="Severity" value={params.get("severity") ?? ""} onChange={(event) => go({ severity: event.target.value })} className={select}>
        <option value="">All severities</option>
        {FRAUD_SEVERITIES.map((level) => (
          <option key={level} value={level}>
            {SEVERITY_LABEL[level]}
          </option>
        ))}
      </select>
      <select aria-label="Status" value={params.get("status") ?? ""} onChange={(event) => go({ status: event.target.value })} className={select}>
        <option value="">All statuses</option>
        {FRAUD_STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABEL[status]}
          </option>
        ))}
      </select>
    </div>
  );
}
