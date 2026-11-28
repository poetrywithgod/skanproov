"use client";

import { FRAUD_SEVERITIES } from "@skanproov/validation";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateSeverityAction } from "@/app/admin/actions";
import { SEVERITY_LABEL, SEVERITY_WINDOW, type FraudSeverity } from "@/lib/admin/fraud-shared";
import { Modal } from "./modal";

/** The "Update severity" pop-up: four levels with their response window, and a reason that is kept on the case. */
export function SeverityDialog({ caseId, caseCode, current, onClose }: { caseId: string; caseCode: string; current: FraudSeverity; onClose: () => void }) {
  const router = useRouter();
  const [severity, setSeverity] = useState<FraudSeverity>(current);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await updateSeverityAction({ caseId, severity, reason });
      if (!result.ok) return setError(result.message);
      router.refresh();
      onClose();
    });
  };

  return (
    <Modal title="Update severity" onClose={onClose}>
      <p className="mt-1 text-sm text-body">Case {caseCode}. Changing the severity changes how long the team has to respond.</p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        <fieldset className="space-y-2">
          <legend className="sr-only">Severity</legend>
          {FRAUD_SEVERITIES.map((level) => (
            <label
              key={level}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${severity === level ? "border-retail bg-retail-soft" : "border-line hover:bg-pill"}`}
            >
              <input type="radio" name="severity" value={level} checked={severity === level} onChange={() => setSeverity(level)} className="size-4 accent-retail" />
              <span>
                <span className="block text-sm font-medium text-ink">{SEVERITY_LABEL[level]}</span>
                <span className="block text-xs text-muted">{SEVERITY_WINDOW[level]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="block">
          <span className="text-sm font-medium text-ink">Reason for the change</span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={500}
            required
            placeholder="What changed since the case was opened?"
            className="mt-1.5 w-full rounded-xl border border-field-border px-3.5 py-2.5 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail"
          />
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
            disabled={pending || severity === current || reason.trim().length < 3}
            className="h-11 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Saving…" : "Update severity"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
