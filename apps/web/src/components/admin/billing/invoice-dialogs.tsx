"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { createInvoiceAction, paymentDetailsAction, recordTransferAction, sendInvoiceAction, sendReminderAction } from "@/app/admin/actions";
import { Modal } from "@/components/admin/fraud/modal";
import { AlertIcon, InfoIcon } from "@/components/admin/icons";
import { invoiceCode, naira, transactionCode, type BillingPlan, type InvoiceDetail } from "@/lib/admin/billing-shared";

const field =
  "mt-1.5 w-full rounded-xl border border-field-border px-3.5 py-2.5 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail";
const label = "text-sm font-medium text-ink";
const cancelButton = "h-11 rounded-xl border border-line px-5 text-sm font-medium text-retail-dark hover:bg-pill";
const primary = "h-11 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark disabled:cursor-not-allowed disabled:opacity-50";

function Notice({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
      <InfoIcon className="mt-0.5 size-5 shrink-0 text-blue-700" />
      <div>
        <p className="font-semibold text-blue-800">{title}</p>
        <p className="mt-0.5">{children}</p>
      </div>
    </div>
  );
}

/** Today in Lagos as yyyy-mm-dd, plus some days. */
export function lagosDay(plusDays = 0): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(Date.now() + plusDays * 86_400_000);
}

/** Staff record that a bank transfer arrived. */
export function RecordTransferDialog({ id, code, businessName, balance, onClose }: { id: string; code: string; businessName: string; balance: number; onClose: () => void }) {
  const router = useRouter();
  const [amount, setAmount] = useState(String(balance));
  const [reference, setReference] = useState("");
  const [receivedOn, setReceivedOn] = useState(lagosDay());
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await recordTransferAction({ id, amount, reference, receivedOn });
      if (!result.ok) return setError(result.message);
      onClose();
      router.refresh();
    });
  };

  return (
    <Modal title="Record transfer" code={code} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-body">
          Record a bank transfer received from <strong className="font-semibold text-ink">{businessName}</strong>. Balance owed: <strong className="font-semibold text-ink">{naira(balance)}</strong>.
        </p>
        <label className="block">
          <span className={label}>Amount received (₦)</span>
          <input type="number" inputMode="decimal" min="1" max={balance} step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} className={field} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Date received</span>
            <input type="date" required max={lagosDay()} value={receivedOn} onChange={(event) => setReceivedOn(event.target.value)} className={field} />
          </label>
          <label className="block">
            <span className={label}>
              Bank reference <span className="font-normal text-muted">(optional)</span>
            </span>
            <input type="text" maxLength={80} value={reference} onChange={(event) => setReference(event.target.value)} className={field} />
          </label>
        </div>
        <Notice title="When you save">The payment is added to the invoice history. Paying the full balance marks the invoice Paid; paying less keeps it open.</Notice>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "Saving…" : "Record transfer"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Records that staff sent the invoice. Nothing is e-mailed from here yet. */
export function SendInvoiceDialog({ id, code, businessName, onClose }: { id: string; code: string; businessName: string; onClose: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () => {
    setError(null);
    start(async () => {
      const result = await sendInvoiceAction({ id });
      if (!result.ok) return setError(result.message);
      onClose();
      router.refresh();
    });
  };
  return (
    <Modal title="Send invoice" code={code} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-body">
          Mark this invoice as sent to <strong className="font-semibold text-ink">{businessName}</strong>.
        </p>
        <Notice title="Not e-mailed yet">SKANPROOV can&apos;t e-mail invoices yet. Download the invoice and send it yourself, then confirm here so the history shows it was sent.</Notice>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button type="button" onClick={send} disabled={pending} className={primary}>
            {pending ? "Saving…" : "Mark as sent"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Records a payment reminder. Nothing is e-mailed from here yet. */
export function SendReminderDialog({ id, code, businessName, onClose }: { id: string; code: string; businessName: string; onClose: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const send = () => {
    setError(null);
    start(async () => {
      const result = await sendReminderAction({ id });
      if (!result.ok) return setError(result.message);
      onClose();
      router.refresh();
    });
  };
  return (
    <Modal title="Send reminder" code={code} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-body">
          Record a payment reminder for <strong className="font-semibold text-ink">{businessName}</strong>.
        </p>
        <Notice title="Not e-mailed yet">SKANPROOV can&apos;t e-mail reminders yet. Contact the customer yourself, then record it here so the history shows the attempt.</Notice>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button type="button" onClick={send} disabled={pending} className={primary}>
            {pending ? "Saving…" : "Record reminder"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

const FIELD = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-[13px] text-muted">{name}</dt>
    <dd className="mt-0.5 text-[15px] font-medium text-ink">{children}</dd>
  </div>
);

/** Payment details for one invoice, loaded when the pop-up opens. */
export function PaymentDetailsDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [state, setState] = useState<{ loading: boolean; detail?: InvoiceDetail; error?: string }>({ loading: true });
  const [reminder, setReminder] = useState(false);

  useEffect(() => {
    let cancelled = false;
    paymentDetailsAction({ id }).then((result) => {
      if (!cancelled) setState(result.ok ? { loading: false, detail: result.detail } : { loading: false, error: result.message });
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const detail = state.detail;
  const payment = detail?.payments[0];
  const code = detail ? invoiceCode(detail.invoiceNo) : undefined;

  if (reminder && detail) return <SendReminderDialog id={detail.id} code={invoiceCode(detail.invoiceNo)} businessName={detail.businessName} onClose={() => { setReminder(false); onClose(); }} />;

  return (
    <Modal title="Payment details" code={payment ? transactionCode(payment.paymentNo) : code} onClose={onClose}>
      {state.loading ? <p className="py-6 text-sm text-muted">Loading…</p> : null}
      {state.error ? (
        <p role="alert" className="py-4 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {detail ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-2xl font-semibold tracking-tight text-ink">{naira(payment?.amount ?? detail.amount)}</p>
            <span className={`rounded-md px-2.5 py-1 text-xs font-medium ${payment?.status === "failed" || detail.status === "failed" ? "bg-danger-soft text-danger" : detail.status === "paid" ? "bg-retail-soft text-retail-dark" : detail.status === "under_review" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-800"}`}>
              {payment?.status === "failed" ? "Payment Failed" : detail.status === "paid" ? "Payment Confirmed" : detail.status === "under_review" ? "Under Review" : payment ? "Part Payment" : "No payment yet"}
            </span>
          </div>
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <FIELD name="Business name">{detail.businessName}</FIELD>
            <FIELD name="Invoice ID">
              <span className="font-mono">{invoiceCode(detail.invoiceNo)}</span>
            </FIELD>
            <FIELD name="Payment method">{payment ? (payment.method === "card" ? "Card via payment gateway" : "Bank transfer") : "Not available"}</FIELD>
            <FIELD name={payment?.method === "card" ? "Initiated" : "Received"}>
              {payment ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", ...(payment.method === "card" ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : {}), timeZone: "Africa/Lagos" }).format(new Date(payment.method === "card" ? payment.createdAt : `${payment.receivedOn}T12:00:00+01:00`)) : "Not available"}
            </FIELD>
            <FIELD name="Transaction reference">{payment?.reference ? <span className="font-mono">{payment.reference}</span> : "Not available"}</FIELD>
            <FIELD name="Transaction ID">{payment ? <span className="font-mono">{transactionCode(payment.paymentNo)}</span> : "Not available"}</FIELD>
          </dl>
          {payment?.status === "failed" ? (
            <div className="flex gap-3 rounded-xl border border-danger/25 bg-danger-soft p-4 text-sm text-ink">
              <AlertIcon className="mt-0.5 size-5 shrink-0 text-danger" />
              <div>
                <p className="font-semibold text-danger">The payment did not go through</p>
                <p className="mt-0.5">{payment.failureReason ?? "The payment gateway reported a failure."} A new reminder can be recorded now.</p>
              </div>
            </div>
          ) : null}
          {detail.status !== "paid" && detail.amount - detail.amountPaid > 0 ? (
            <p className="text-sm text-body">
              Balance still owed: <strong className="font-semibold text-ink">{naira(detail.amount - detail.amountPaid)}</strong>
            </p>
          ) : null}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className={cancelButton}>
              Close
            </button>
            {detail.status !== "paid" ? (
              <button type="button" onClick={() => setReminder(true)} className={primary}>
                Send reminder
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

/** A new invoice: the plan, plus overage for codes above the plan's allowance. */
export function NewInvoiceDialog({ manufacturers, plans, onClose }: { manufacturers: { id: string; name: string }[]; plans: BillingPlan[]; onClose: () => void }) {
  const router = useRouter();
  const [manufacturerId, setManufacturerId] = useState("");
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const [extraCodes, setExtraCodes] = useState("0");
  const [dueOn, setDueOn] = useState(lagosDay(14));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const plan = plans.find((p) => p.id === planId);
  const extra = Math.max(0, Math.floor(Number(extraCodes) || 0));
  const total = (plan?.monthlyPrice ?? 0) + extra * (plan?.overagePerCode ?? 0);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await createInvoiceAction({ manufacturerId, planId, extraCodes, dueOn });
      if (!result.ok) return setError(result.message);
      onClose();
      router.push(`/admin/payments/${result.id}`);
    });
  };

  return (
    <Modal title="New invoice" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className={label}>Manufacturer</span>
          <select required value={manufacturerId} onChange={(event) => setManufacturerId(event.target.value)} className={field}>
            <option value="">Choose a manufacturer</option>
            {manufacturers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Plan</span>
            <select required value={planId} onChange={(event) => setPlanId(event.target.value)} className={field}>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {naira(p.monthlyPrice)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={label}>Due date</span>
            <input type="date" required min={lagosDay()} max={lagosDay(120)} value={dueOn} onChange={(event) => setDueOn(event.target.value)} className={field} />
          </label>
        </div>
        <label className="block">
          <span className={label}>
            Codes above the plan <span className="font-normal text-muted">(optional)</span>
          </span>
          <input type="number" inputMode="numeric" min="0" max="10000000" step="1" value={extraCodes} onChange={(event) => setExtraCodes(event.target.value)} className={field} />
          <span className="mt-1 block text-xs text-muted">Charged at {naira(plan?.overagePerCode ?? 0)} per code.</span>
        </label>
        <p className="flex items-baseline justify-between rounded-xl bg-pill px-4 py-3 text-sm text-body">
          <span>Invoice total</span>
          <strong className="text-lg font-semibold text-ink">{naira(total)}</strong>
        </p>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button type="submit" disabled={pending || !manufacturerId} className={primary}>
            {pending ? "Creating…" : "Create invoice"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
