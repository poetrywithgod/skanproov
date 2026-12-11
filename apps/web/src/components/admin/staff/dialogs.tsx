"use client";

import { INVITE_ROLE_IDS } from "@skanproov/validation";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { cancelInvitationAction, inviteStaffAction, reinstateStaffAction, removeStaffAction, requestRoleChangeAction, suspendStaffAction, type AdminActionResult } from "@/app/admin/actions";
import { Modal } from "@/components/admin/fraud/modal";
import { InfoIcon } from "@/components/admin/icons";
import { ROLE_LABEL, roleSummary, type StaffRole } from "@/lib/admin/access";
import { STAFF_ROLE_IDS } from "@skanproov/validation";

const field = "mt-1.5 w-full rounded-xl border border-field-border px-3.5 py-2.5 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail";
const cancelButton = "h-11 rounded-xl border border-line px-5 text-sm font-medium text-retail-dark hover:bg-pill";
const primary = "h-11 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark disabled:opacity-60";
const danger = "h-11 rounded-xl bg-danger px-5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60";

/** Runs an action, shows its error, refreshes the page and closes on success. */
function useRun(onClose: () => void) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (action: () => Promise<AdminActionResult>, then?: () => void) => {
    setError(null);
    start(async () => {
      const result = await action();
      if (!result.ok) return setError(result.message);
      router.refresh();
      if (then) then();
      else onClose();
    });
  };
  return { error, pending, run, setError };
}

function Footer({ error, children }: { error: string | null; children: ReactNode }) {
  return (
    <>
      {error ? (
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="mt-6 flex justify-end gap-3 border-t border-line pt-5">{children}</div>
    </>
  );
}

/** Add staff member. Nothing is e-mailed (D35): the person signs up or signs in with this e-mail and opens the console. */
export function AddStaffDialog({ onClose }: { onClose: () => void }) {
  const { error, pending, run } = useRun(onClose);
  const [form, setForm] = useState({ name: "", email: "", department: "", role: "" });
  const [done, setDone] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  if (done) {
    return (
      <Modal title="Add staff member" onClose={onClose}>
        <p className="text-sm leading-relaxed text-ink">
          The invitation for <strong>{form.name}</strong> is ready. Nothing was e-mailed, so ask them to sign up or sign in with <strong>{form.email.toLowerCase()}</strong> and open the console. They become <strong>{ROLE_LABEL[form.role as StaffRole]}</strong> the first time they do.
        </p>
        <div className="mt-6 flex justify-end border-t border-line pt-5">
          <button type="button" onClick={onClose} className={primary}>
            Done
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Add staff member" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => inviteStaffAction(form), () => setDone(true));
        }}
      >
        <label className="block text-sm font-medium text-ink">
          Full name
          <input value={form.name} onChange={set("name")} required autoComplete="off" className={field} />
        </label>
        <label className="mt-4 block text-sm font-medium text-ink">
          Work email
          <input type="email" value={form.email} onChange={set("email")} required autoComplete="off" placeholder="name@skanproov.example" className={field} />
        </label>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-ink">
            Department <span className="font-normal text-muted">(optional)</span>
            <input value={form.department} onChange={set("department")} maxLength={80} className={field} />
          </label>
          <label className="block text-sm font-medium text-ink">
            Assigned role
            <select value={form.role} onChange={set("role")} required className={field}>
              <option value="" disabled>
                Choose a role
              </option>
              {INVITE_ROLE_IDS.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted">Nothing is e-mailed yet. After you create the invitation, ask them to sign up or sign in with this e-mail. The Super Admin role is given later, with a second Super Admin&apos;s approval.</p>
        <Footer error={error}>
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "Saving…" : "Create invitation"}
          </button>
        </Footer>
      </form>
    </Modal>
  );
}

/** Role & permissions: pick a role; a second Super Admin has to approve. */
export function RoleDialog({ id, name, current, onClose }: { id: string; name: string; current: StaffRole; onClose: () => void }) {
  const { error, pending, run } = useRun(onClose);
  const [role, setRole] = useState<StaffRole>(current);
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <Modal title="Role & permissions" onClose={onClose}>
        <p className="text-sm leading-relaxed text-ink">
          The change to <strong>{ROLE_LABEL[role]}</strong> for <strong>{name}</strong> is waiting for another Super Admin. Their role stays <strong>{ROLE_LABEL[current]}</strong> until it is approved.
        </p>
        <div className="mt-6 flex justify-end border-t border-line pt-5">
          <button type="button" onClick={onClose} className={primary}>
            Done
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Role & permissions" tag={name} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => requestRoleChangeAction({ id, role, reason }), () => setSent(true));
        }}
      >
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink">Role</legend>
          {STAFF_ROLE_IDS.map((r) => (
            <label key={r} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 ${role === r ? "border-retail bg-retail-soft" : "border-line hover:bg-pill"}`}>
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="mt-1 size-4 accent-retail" />
              <span>
                <span className="block text-sm font-medium text-ink">
                  {ROLE_LABEL[r]}
                  {r === current ? " (current)" : ""}
                </span>
                <span className="block text-xs text-muted">Can open: {roleSummary(r)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="mt-4 block text-sm font-medium text-ink">
          Reason <span className="font-normal text-muted">(optional)</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={400} className={field} />
        </label>
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-[#eaf0fb] px-3 py-2.5 text-xs leading-relaxed text-[#1e3a9a]">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />A role change needs a second Super Admin to approve it. It can never be approved by the person who asked.
        </p>
        <Footer error={error}>
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button type="submit" disabled={pending || role === current} className={primary}>
            {pending ? "Sending…" : "Request change"}
          </button>
        </Footer>
      </form>
    </Modal>
  );
}

export function SuspendDialog({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const { error, pending, run } = useRun(onClose);
  const [reason, setReason] = useState("");
  return (
    <Modal title="Suspend account" tag={name} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => suspendStaffAction({ id, reason }));
        }}
      >
        <p className="text-sm leading-relaxed text-body">{name} will be signed out of every device and can&apos;t use the console until you reinstate them. Their notes and decisions stay on the records.</p>
        <label className="mt-4 block text-sm font-medium text-ink">
          Reason <span className="font-normal text-muted">(optional)</span>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={400} className={field} />
        </label>
        <Footer error={error}>
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button type="submit" disabled={pending} className={danger}>
            {pending ? "Suspending…" : "Suspend account"}
          </button>
        </Footer>
      </form>
    </Modal>
  );
}

type ConfirmKind = "remove" | "reinstate" | "cancel_invitation";
const CONFIRM: Record<ConfirmKind, { title: string; body: (name: string) => string; button: string; tone: "danger" | "primary" }> = {
  remove: { title: "Remove access", body: (n) => `${n} will lose all staff access and be signed out everywhere. Their account stays as a normal account, and their notes and decisions stay on the records.`, button: "Remove access", tone: "danger" },
  reinstate: { title: "Reinstate account", body: (n) => `${n} will be able to sign in to the console again with the same role.`, button: "Reinstate", tone: "primary" },
  cancel_invitation: { title: "Cancel invitation", body: (n) => `The invitation for ${n} will stop working.`, button: "Cancel invitation", tone: "danger" },
};

export function ConfirmDialog({ kind, id, name, onClose, onDone }: { kind: ConfirmKind; id: string; name: string; onClose: () => void; onDone?: () => void }) {
  const { error, pending, run } = useRun(onClose);
  const c = CONFIRM[kind];
  const action = () => (kind === "remove" ? removeStaffAction({ id }) : kind === "reinstate" ? reinstateStaffAction({ id }) : cancelInvitationAction({ id }));
  return (
    <Modal title={c.title} tag={name} onClose={onClose}>
      <p className="text-sm leading-relaxed text-body">{c.body(name)}</p>
      <Footer error={error}>
        <button type="button" onClick={onClose} className={cancelButton}>
          Keep
        </button>
        <button type="button" disabled={pending} onClick={() => run(action, () => (onDone ? onDone() : onClose()))} className={c.tone === "danger" ? danger : primary}>
          {pending ? "Working…" : c.button}
        </button>
      </Footer>
    </Modal>
  );
}
