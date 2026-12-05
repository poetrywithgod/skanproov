"use client";

import type { ApplicationKind } from "@skanproov/validation";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { assignApplicationAction } from "@/app/admin/actions";
import type { StaffMember } from "@/lib/admin/fraud-shared";

/** "Assigned reviewer": saves as soon as someone is chosen. */
export function ReviewerSelect({ kind, id, current, staff, disabled }: { kind: ApplicationKind; id: string; current: string | null; staff: StaffMember[]; disabled?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(current ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div>
      <select
        aria-label="Assigned reviewer"
        value={value}
        disabled={disabled || pending}
        onChange={(event) => {
          const next = event.target.value;
          if (!next) return;
          setValue(next);
          setError(null);
          start(async () => {
            const result = await assignApplicationAction({ kind, id, reviewerId: next });
            if (!result.ok) {
              setValue(current ?? "");
              return setError(result.message);
            }
            router.refresh();
          });
        }}
        className="h-11 w-full rounded-xl border border-field-border bg-white px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-retail disabled:opacity-60"
      >
        <option value="">Unassigned</option>
        {staff.map((member) => (
          <option key={member.id} value={member.id}>
            {member.name}
          </option>
        ))}
      </select>
      {error ? (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
