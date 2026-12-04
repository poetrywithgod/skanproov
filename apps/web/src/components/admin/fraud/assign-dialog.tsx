"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { assignCaseAction } from "@/app/admin/actions";
import type { StaffMember } from "@/lib/admin/fraud-shared";
import { Modal } from "./modal";

export function AssignDialog({
  caseId,
  caseCode,
  staff,
  currentId,
  onClose,
}: {
  caseId: string;
  caseCode: string;
  staff: StaffMember[];
  currentId: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [analyst, setAnalyst] = useState(currentId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await assignCaseAction({ caseId, analystId: analyst });
      if (!result.ok) return setError(result.message);
      router.refresh();
      onClose();
    });
  };

  return (
    <Modal title={currentId ? "Reassign analyst" : "Assign analyst"} onClose={onClose}>
      <p className="mt-1 text-sm text-muted">{caseCode}</p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink">Who should investigate this case?</legend>
          {staff.map((member) => (
            <label
              key={member.id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${analyst === member.id ? "border-retail bg-retail-soft" : "border-line hover:bg-pill"}`}
            >
              <input type="radio" name="analyst" value={member.id} checked={analyst === member.id} onChange={() => setAnalyst(member.id)} className="size-4 accent-retail" />
              <span>
                <span className="block text-sm font-medium text-ink">
                  {member.name}
                  {member.id === currentId ? " (current)" : ""}
                </span>
                <span className="block text-xs text-muted">
                  {member.openCases} open {member.openCases === 1 ? "case" : "cases"}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="h-11 rounded-xl border border-line px-5 text-sm font-medium text-ink hover:bg-pill">
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending || !analyst || analyst === currentId}
            className="h-11 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Saving…" : "Assign analyst"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
