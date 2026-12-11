"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decideRequestAction } from "@/app/admin/actions";
import { ROLE_LABEL, isStaffRole } from "@/lib/admin/access";
import type { ChangeRequest } from "@/lib/admin/staff-shared";
import { formatNoteDate } from "@/lib/admin/format";

function describe(r: ChangeRequest): { title: string; detail: string } {
  if (r.kind === "fraud_thresholds") {
    const p = r.payload;
    return { title: "Fraud detection thresholds", detail: `${p.fraud_duplicate_scans} scans in ${p.fraud_duplicate_hours} hours · ${p.fraud_locations} locations · ${p.fraud_expired_scans} expired-code scans` };
  }
  const from = String(r.payload.from ?? "");
  const to = String(r.payload.role ?? "");
  return { title: `Role change for ${r.targetName}`, detail: `${isStaffRole(from) ? ROLE_LABEL[from] : from} → ${isStaffRole(to) ? ROLE_LABEL[to] : to}` };
}

/** Changes waiting for a second Super Admin. You can decide the ones someone else asked for. */
export function RequestsPanel({ requests, meId }: { requests: ChangeRequest[]; meId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  const decide = (id: string, approve: boolean) => {
    setError(null);
    setBusy(id);
    start(async () => {
      const r = await decideRequestAction({ id, approve, note: "" });
      setBusy(null);
      if (!r.ok) return setError(r.message);
      router.refresh();
    });
  };

  return (
    <section aria-labelledby="requests" className="rounded-2xl border border-line bg-white">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 id="requests" className="text-base font-semibold tracking-normal text-ink">
          Waiting for approval
        </h2>
        <span className="text-sm text-muted">{requests.length} {requests.length === 1 ? "request" : "requests"}</span>
      </div>
      {requests.length === 0 ? (
        <p className="px-5 py-8 text-sm text-muted">Nothing is waiting for approval.</p>
      ) : (
        <ul className="divide-y divide-row-line">
          {requests.map((r) => {
            const d = describe(r);
            const mine = r.requestedBy === meId;
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-ink">{d.title}</p>
                  <p className="text-sm text-body">{d.detail}</p>
                  <p className="mt-0.5 text-[13px] text-muted">
                    Asked by {mine ? "you" : r.requestedByName} · {formatNoteDate(r.createdAt)}
                    {r.reason ? ` · “${r.reason}”` : ""}
                  </p>
                </div>
                {mine ? (
                  <span className="rounded-md bg-pill px-2.5 py-1 text-xs font-medium text-body">Waiting for another Super Admin</span>
                ) : (
                  <div className="flex gap-2">
                    <button type="button" disabled={busy === r.id} onClick={() => decide(r.id, false)} className="h-9 rounded-lg border border-line px-4 text-sm font-medium text-retail-dark hover:bg-pill disabled:opacity-60">
                      Decline
                    </button>
                    <button type="button" disabled={busy === r.id} onClick={() => decide(r.id, true)} className="h-9 rounded-lg bg-retail px-4 text-sm font-medium text-white hover:bg-retail-dark disabled:opacity-60">
                      Approve
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error ? (
        <p role="alert" className="border-t border-line px-5 py-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}
