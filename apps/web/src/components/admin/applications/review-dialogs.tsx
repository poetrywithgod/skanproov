"use client";

import type { ApplicationKind } from "@skanproov/validation";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { reviewApplicationAction } from "@/app/admin/actions";
import { Modal } from "@/components/admin/fraud/modal";

export type ReviewDialogKind = "approve" | "request_info" | "reject";

const field =
  "mt-1.5 w-full rounded-xl border border-field-border px-3.5 py-2.5 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail";
const cancelButton = "h-11 rounded-xl border border-line px-5 text-sm font-medium text-retail-dark hover:bg-pill";

/** The Approve, Request information and Reject pop-ups. */
export function ReviewDialog({ kind, id, code, name, dialog, onClose }: { kind: ApplicationKind; id: string; code: string; name: string; dialog: ReviewDialogKind; onClose: () => void }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [extra, setExtra] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await reviewApplicationAction({ kind, id, action: dialog, message, extra });
      if (!result.ok) return setError(result.message);
      onClose();
      router.refresh();
    });
  };

  const title = dialog === "approve" ? "Approve application" : dialog === "request_info" ? "Request information" : "Reject application";
  const canSend = dialog === "approve" || message.trim().length >= 3;

  return (
    <Modal title={title} onClose={onClose}>
      <p className="mt-1 font-mono text-xs text-muted">{code}</p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {dialog === "approve" ? (
          <p className="text-sm text-body">
            {kind === "manufacturer"
              ? `Approving creates the company account for ${name} and gives its first person access to the manufacturer portal.`
              : `Approving ${name} lets its first branch receive cartons and connect to manufacturers.`}{" "}
            This cannot be undone here.
          </p>
        ) : null}

        {dialog === "request_info" ? (
          <>
            <label className="block">
              <span className="text-sm font-medium text-ink">Missing information</span>
              <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} maxLength={900} required placeholder="e.g. A valid regulatory certificate (current one expires 30 Nov)" className={field} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">
                Message to applicant <span className="font-normal text-muted">(optional)</span>
              </span>
              <textarea value={extra} onChange={(event) => setExtra(event.target.value)} rows={3} maxLength={600} className={field} />
            </label>
            <div className="rounded-xl border border-retail/20 bg-retail-soft p-3.5 text-sm text-body">
              <p className="font-medium text-ink">When you send</p>
              <p className="mt-0.5">The status changes to Awaiting information and the applicant sees your request when they sign in. Once they respond, the application returns to the review queue. They are not e-mailed yet.</p>
            </div>
          </>
        ) : null}

        {dialog === "reject" ? (
          <label className="block">
            <span className="text-sm font-medium text-ink">Reason for rejecting</span>
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={4} maxLength={900} required placeholder="The applicant sees this reason" className={field} />
          </label>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending || !canSend}
            className={`h-11 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 ${dialog === "reject" ? "bg-danger hover:opacity-90" : "bg-retail hover:bg-retail-dark"}`}
          >
            {pending ? "Saving…" : dialog === "approve" ? "Approve" : dialog === "request_info" ? "Send request" : "Reject"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
