"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { updateSettingsAction } from "@/app/admin/actions";

const input = "h-11 w-full rounded-xl border border-field-border px-3.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-retail disabled:bg-surface-soft disabled:text-muted";

function Row({ title, note, unit, children }: { title: string; note: string; unit: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-row-line px-5 py-4 last:border-0">
      <div className="min-w-0 max-w-sm">
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-muted">{note}</p>
      </div>
      <div className="flex items-center gap-3">
        <div className="w-32">{children}</div>
        <span className="w-12 text-sm text-body">{unit}</span>
      </div>
    </div>
  );
}

function Card({ id, title, children, footer }: { id: string; title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-6 rounded-2xl border border-line bg-white">
      <h2 id={`${id}-h`} className="border-b border-line px-5 py-4 text-base font-semibold tracking-normal text-ink">
        {title}
      </h2>
      {children}
      {footer}
    </section>
  );
}

export function NotConnected() {
  return <span className="rounded-md bg-pill px-2 py-0.5 text-xs font-medium text-muted">Not connected yet</span>;
}

/** Application review target, payment reminder rules and the grace period. Only the maximum reminders and the grace period are editable: nothing reads the others yet (D43). */
export function RulesCards({ reviewDays, intervalDays, maxReminders, graceDays }: { reviewDays: number; intervalDays: number; maxReminders: number; graceDays: number }) {
  const router = useRouter();
  const [max, setMax] = useState(String(maxReminders));
  const [grace, setGrace] = useState(String(graceDays));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const save = () => {
    setMessage(null);
    start(async () => {
      const r = await updateSettingsAction({ maxReminders: max, graceDays: grace });
      if (!r.ok) return setMessage({ ok: false, text: r.message });
      router.refresh();
      setMessage({ ok: true, text: "Saved." });
    });
  };
  const dirty = max !== String(maxReminders) || grace !== String(graceDays);
  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5">
      <p role="status" className={`text-sm ${message?.ok ? "text-retail-dark" : "text-danger"}`}>
        {message?.text ?? ""}
      </p>
      <button type="button" onClick={save} disabled={pending || !dirty} className="h-10 rounded-lg bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark disabled:opacity-50">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </div>
  );

  return (
    <>
      <Card id="review" title="Application review targets">
        <Row title="Review target" note="Open applications older than this are highlighted in the queue. The queue uses a fixed target for now." unit="days">
          <input value={reviewDays} disabled readOnly aria-label="Review target in days" className={input} />
        </Row>
        <div className="border-t border-row-line px-5 py-3">
          <NotConnected />
        </div>
      </Card>

      <Card id="reminders" title="Payment reminder rules" footer={footer}>
        <Row title="Days between reminders" note="Interval used to set the next reminder date. Reminders are sent by hand for now." unit="days">
          <input value={intervalDays} disabled readOnly aria-label="Days between reminders" className={input} />
        </Row>
        <Row title="Maximum reminders per invoice" note="Reminders stop after this many attempts" unit="sends">
          <input type="number" inputMode="numeric" min={1} max={20} value={max} onChange={(e) => setMax(e.target.value)} aria-label="Maximum reminders per invoice" className={input} />
        </Row>
      </Card>

      <Card id="grace" title="Subscription grace period" footer={footer}>
        <Row title="Grace period" note="Days after the due date, set on each new invoice. Restricting code generation afterwards is not connected yet." unit="days">
          <input type="number" inputMode="numeric" min={0} max={90} value={grace} onChange={(e) => setGrace(e.target.value)} aria-label="Grace period in days" className={input} />
        </Row>
      </Card>
    </>
  );
}
