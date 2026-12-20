"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AUDIT_PERIODS, AUDIT_SOURCES } from "@/lib/admin/audit-shared";

/** Search, area and period. They live in the address, so a filtered list survives a refresh. */
export function AuditFilters() {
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

  const select =
    "h-11 rounded-xl border border-field-border bg-white px-3.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-retail";
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          go({ q: search.trim() });
        }}
        className="flex-1 sm:min-w-64"
      >
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          maxLength={80}
          aria-label="Search the audit log"
          placeholder="Search by person, case, application or invoice"
          className="h-11 w-full rounded-xl border border-field-border bg-white px-3.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-retail"
        />
      </form>
      <select
        aria-label="Area"
        value={params.get("source") ?? ""}
        onChange={(event) => go({ source: event.target.value })}
        className={select}
      >
        <option value="">All areas</option>
        {AUDIT_SOURCES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Period"
        value={params.get("period") ?? ""}
        onChange={(event) => go({ period: event.target.value })}
        className={select}
      >
        {AUDIT_PERIODS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
    </div>
  );
}
