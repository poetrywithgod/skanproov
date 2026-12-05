"use client";

import type { ApplicationKind, ApplicationStatus } from "@skanproov/validation";
import { useState } from "react";
import { ReviewDialog, type ReviewDialogKind } from "./review-dialogs";

/** Request information, Reject and Approve at the top of an application. */
export function ApplicationToolbar({ kind, id, code, name, status }: { kind: ApplicationKind; id: string; code: string; name: string; status: ApplicationStatus }) {
  const [dialog, setDialog] = useState<ReviewDialogKind | null>(null);
  if (status === "approved" || status === "rejected") return null;
  const pending = status === "pending";
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {pending ? (
          <button type="button" onClick={() => setDialog("request_info")} className="h-10 rounded-xl border border-line bg-white px-4 text-sm font-medium text-retail-dark hover:bg-pill">
            Request information
          </button>
        ) : null}
        <button type="button" onClick={() => setDialog("reject")} className="h-10 rounded-xl border border-danger/40 bg-white px-4 text-sm font-medium text-danger hover:bg-danger-soft">
          Reject
        </button>
        {pending ? (
          <button type="button" onClick={() => setDialog("approve")} className="h-10 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark">
            Approve
          </button>
        ) : null}
      </div>
      {dialog ? <ReviewDialog kind={kind} id={id} code={code} name={name} dialog={dialog} onClose={() => setDialog(null)} /> : null}
    </>
  );
}
