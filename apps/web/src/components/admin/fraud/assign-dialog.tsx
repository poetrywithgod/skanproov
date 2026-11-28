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
      <p className="mt-1 text-sm text-body">Case {caseCode}. The person you choose investigates it.</p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-ink">Analyst</span>
          <select
            value={analyst}
            onChange={(event) => setAnalyst(event.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-field-border bg-white px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-retail"
          >
            <option value="">Choose a member of staff</option>
            {staff.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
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
            {pending ? "Saving…" : "Assign"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
