"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { proposeThresholdsAction } from "@/app/admin/actions";
import { Modal } from "@/components/admin/fraud/modal";
import { InfoIcon } from "@/components/admin/icons";
import type { PlatformSettings } from "@/lib/admin/staff-shared";
import { site } from "@/lib/site";

const field = "mt-1.5 w-full rounded-xl border border-field-border px-3.5 py-2.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-retail";

function ProposeDialog({ s, onClose }: { s: PlatformSettings; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState({ scans: String(s.duplicateScans), hours: String(s.duplicateHours), locations: String(s.locations), expired: String(s.expiredScans), reason: "" });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((x) => ({ ...x, [k]: e.target.value }));

  if (done) {
    return (
      <Modal title="Propose change" onClose={onClose}>
        <p className="text-sm leading-relaxed text-ink">Your proposal is waiting for another Super Admin. The thresholds stay as they are until it is approved.</p>
        <div className="mt-6 flex justify-end border-t border-line pt-5">
          <button type="button" onClick={onClose} className="h-11 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark">
            Done
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Propose change" code="Fraud thresholds" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const r = await proposeThresholdsAction(v);
            if (!r.ok) return setError(r.message);
            router.refresh();
            setDone(true);
          });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-ink">
            Duplicate-scan alert (scans)
            <input type="number" inputMode="numeric" min={2} max={50} value={v.scans} onChange={set("scans")} required className={field} />
          </label>
          <label className="block text-sm font-medium text-ink">
            …within (hours)
            <input type="number" inputMode="numeric" min={1} max={168} value={v.hours} onChange={set("hours")} required className={field} />
          </label>
          <label className="block text-sm font-medium text-ink">
            Multi-location alert (locations)
            <input type="number" inputMode="numeric" min={2} max={20} value={v.locations} onChange={set("locations")} required className={field} />
          </label>
          <label className="block text-sm font-medium text-ink">
            Expired-code scan alert (scans)
            <input type="number" inputMode="numeric" min={1} max={50} value={v.expired} onChange={set("expired")} required className={field} />
          </label>
        </div>
        <label className="mt-4 block text-sm font-medium text-ink">
          Reason <span className="font-normal text-muted">(optional)</span>
          <textarea value={v.reason} onChange={set("reason")} rows={2} maxLength={400} className={field} />
        </label>
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-[#eaf0fb] px-3 py-2.5 text-xs leading-relaxed text-[#1e3a9a]">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          The new values apply only after a second Super Admin approves.
        </p>
        {error ? (
          <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex justify-end gap-3 border-t border-line pt-5">
          <button type="button" onClick={onClose} className="h-11 rounded-xl border border-line px-5 text-sm font-medium text-retail-dark hover:bg-pill">
            Cancel
          </button>
          <button type="submit" disabled={pending} className="h-11 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark disabled:opacity-60">
            {pending ? "Sending…" : "Send proposal"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** The footer of the Fraud detection thresholds card: View approvals and Propose change. */
export function ThresholdActions({ settings }: { settings: PlatformSettings }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`${site.admin.staff}?view=requests`} className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm font-medium text-retail-dark hover:bg-pill">
          View approvals
        </Link>
        <button type="button" disabled={Boolean(settings.pendingThresholds)} onClick={() => setOpen(true)} className="h-10 rounded-lg bg-retail px-4 text-sm font-medium text-white hover:bg-retail-dark disabled:opacity-50">
          Propose change
        </button>
      </div>
      {open ? <ProposeDialog s={settings} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
