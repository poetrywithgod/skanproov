"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { StaffMember } from "@/lib/admin/fraud-shared";

/** Search, type and reviewer. They live in the address, so a filtered list survives a refresh. */
export function ApplicationFilters({ staff }: { staff: StaffMember[] }) {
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
          placeholder="Search by ID or business"
          aria-label="Search applications"
          className="h-11 w-full rounded-xl border border-field-border bg-white px-4 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail"
        />
      </form>
      <select aria-label="Type" value={params.get("kind") ?? ""} onChange={(event) => go({ kind: event.target.value })} className={select}>
        <option value="">All types</option>
        <option value="manufacturer">Manufacturer</option>
        <option value="retailer">Retailer</option>
      </select>
      <select aria-label="Reviewer" value={params.get("reviewer") ?? ""} onChange={(event) => go({ reviewer: event.target.value })} className={select}>
        <option value="">All reviewers</option>
        <option value="unassigned">Unassigned</option>
        {staff.map((member) => (
          <option key={member.id} value={member.id}>
            {member.name}
          </option>
        ))}
      </select>
    </div>
  );
}
