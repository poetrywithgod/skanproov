"use client";

import type { ApplicationKind } from "@skanproov/validation";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { reviewApplicationAction } from "@/app/admin/actions";
import { Modal } from "@/components/admin/fraud/modal";
import { CheckCircleIcon, InfoIcon } from "@/components/admin/icons";

export type ReviewDialogKind = "approve" | "request_info" | "reject";

const REJECT_REASONS = [
  "Incomplete or unreadable documents",
  "Invalid RC or regulatory number",
  "Business details could not be verified",
  "Duplicate application",
  "Not eligible for the platform",
] as const;

const field =
  "mt-1.5 w-full rounded-xl border border-field-border px-3.5 py-2.5 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail";
const cancelButton = "h-11 rounded-xl border border-line px-5 text-sm font-medium text-retail-dark hover:bg-pill";

/** The Approve, Request information and Reject pop-ups. */
export function ReviewDialog({ kind, id, code, name, dialog, onClose }: { kind: ApplicationKind; id: string; code: string; name: string; dialog: ReviewDialogKind; onClose: () => void }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [extra, setExtra] = useState("");
  const [reasons, setReasons] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    // A rejection sends the ticked reasons, then the explanation. The applicant sees this text.
    const sent = dialog === "reject" ? [reasons.join("; "), extra.trim()].filter(Boolean).join("\n\n") : message;
    start(async () => {
      const result = await reviewApplicationAction({ kind, id, action: dialog, message: sent, extra: dialog === "reject" ? "" : extra });
      if (!result.ok) return setError(result.message);
      onClose();
      router.refresh();
    });
  };

  const title = dialog === "approve" ? "Approve application" : dialog === "request_info" ? "Request information" : "Reject application";
  const canSend = dialog === "approve" || (dialog === "reject" ? reasons.length > 0 : message.trim().length >= 3);
  const toggle = (reason: string) => setReasons((list) => (list.includes(reason) ? list.filter((r) => r !== reason) : [...list, reason]));

  return (
    <Modal title={title} code={code} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {dialog === "approve" ? (
          <>
            <p className="text-sm text-ink">
              Approve <strong className="font-semibold">{name}</strong> as a {kind} on SKANPROOV?
            </p>
            <div className="flex gap-3 rounded-xl border border-retail/25 bg-retail-soft p-4 text-sm text-body">
              <CheckCircleIcon className="mt-0.5 size-5 shrink-0 text-retail-dark" />
              <div>
                <p className="font-semibold text-retail-dark">When you confirm</p>
                <p className="mt-0.5">
                  The status changes to Approved and your name and today&apos;s date are recorded.{" "}
                  {kind === "manufacturer" ? "The company account is created and its first person gets access to the manufacturer portal. " : "The first branch can receive cartons and connect to manufacturers. "}
                  The applicant sees the decision when they sign in. They are not e-mailed yet.
                </p>
              </div>
            </div>
            <label className="block">
              <span className="text-sm font-medium text-ink">
                Note <span className="font-normal text-muted">(optional, kept in the application history)</span>
              </span>
              <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} maxLength={900} placeholder="Welcome message or next steps" className={field} />
            </label>
          </>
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
            <div className="flex gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
              <InfoIcon className="mt-0.5 size-5 shrink-0 text-blue-700" />
              <div>
                <p className="font-semibold text-blue-800">When you send</p>
                <p className="mt-0.5">
                  The status changes to Awaiting Information and the applicant sees your request when they sign in. Once they respond, the application returns to the review queue. They are not e-mailed yet.
                </p>
              </div>
            </div>
          </>
        ) : null}

        {dialog === "reject" ? (
          <>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium text-ink">Why is {name} being rejected?</legend>
              {REJECT_REASONS.map((reason) => (
                <label key={reason} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm text-ink ${reasons.includes(reason) ? "border-retail bg-retail-soft" : "border-line hover:bg-pill"}`}>
                  <input type="checkbox" checked={reasons.includes(reason)} onChange={() => toggle(reason)} className="size-4 accent-retail" />
                  {reason}
                </label>
              ))}
            </fieldset>
            <label className="block">
              <span className="text-sm font-medium text-ink">
                Additional explanation <span className="font-normal text-muted">(optional)</span>
              </span>
              <textarea value={extra} onChange={(event) => setExtra(event.target.value)} rows={3} maxLength={600} className={field} />
            </label>
            <p className="text-xs text-muted">The applicant sees the reasons you choose and your explanation.</p>
          </>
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
            {pending ? "Saving…" : dialog === "approve" ? "Confirm approval" : dialog === "request_info" ? "Send request" : "Reject application"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
