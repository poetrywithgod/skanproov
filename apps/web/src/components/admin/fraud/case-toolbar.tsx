"use client";

import { FRAUD_CLASSIFICATIONS, type FraudClassification } from "@skanproov/validation";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { classifyCaseAction, closeCaseAction, escalateCaseAction, type AdminActionResult } from "@/app/admin/actions";
import { CLASSIFICATION_HELP, CLASSIFICATION_LABEL, type FraudStatus } from "@/lib/admin/fraud-shared";
import { formatDate } from "@/lib/admin/format";
import { Modal } from "./modal";

type Props = {
  caseId: string;
  caseCode: string;
  status: FraudStatus;
  classification: FraudClassification | null;
  manufacturerName: string;
  escalatedAt: string | null;
  scanCount: number;
  reportCount: number;
};

const field =
  "mt-1.5 w-full rounded-xl border border-field-border px-3.5 py-2.5 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail";
const secondary = "h-10 rounded-xl border border-line bg-white px-4 text-sm font-medium text-retail-dark hover:bg-pill";
const primary = "h-11 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark disabled:cursor-not-allowed disabled:opacity-50";
const cancel = "h-11 rounded-xl border border-line px-5 text-sm font-medium text-retail-dark hover:bg-pill";

function Error({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-sm text-danger">
      {message}
    </p>
  ) : null;
}

function Choice({ checked, onChange, label, help, disabled, type = "radio" }: { checked: boolean; onChange: () => void; label: string; help?: string; disabled?: boolean; type?: "radio" | "checkbox" }) {
  return (
    <label className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"} ${checked ? "border-retail bg-retail-soft" : "border-line hover:bg-pill"}`}>
      <input type={type} checked={checked} onChange={onChange} disabled={disabled} className="mt-0.5 size-4 accent-retail" />
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {help ? <span className="block text-xs text-muted">{help}</span> : null}
      </span>
    </label>
  );
}

/** Classify, Escalate to manufacturer and Close case: the three buttons at the top of a case and their pop-ups. */
export function CaseToolbar({ caseId, caseCode, status, classification, manufacturerName, escalatedAt, scanCount, reportCount }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"classify" | "escalate" | "close" | null>(null);

  const [choice, setChoice] = useState<FraudClassification | "needs_more_data" | "">("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [scans, setScans] = useState(false);
  const [reports, setReports] = useState(false);
  const [finalClass, setFinalClass] = useState<FraudClassification | "">(classification ?? "");
  const [summary, setSummary] = useState("");
  const [resolution, setResolution] = useState("");

  const reset = () => {
    setDialog(null);
    setError(null);
    setChoice("");
    setNote("");
    setMessage("");
    setScans(false);
    setReports(false);
    setSummary("");
    setResolution("");
  };

  const send = (call: () => Promise<AdminActionResult>) => {
    setError(null);
    start(async () => {
      const result = await call();
      if (!result.ok) return setError(result.message);
      reset();
      router.refresh();
    });
  };

  const awaiting = status === "awaiting_manufacturer";

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={secondary} onClick={() => setDialog("classify")}>
          Classify
        </button>
        <button type="button" className={secondary} onClick={() => setDialog("escalate")}>
          {awaiting ? "Send follow-up" : "Escalate to manufacturer"}
        </button>
        <button type="button" className="h-10 rounded-xl bg-danger px-4 text-sm font-medium text-white hover:opacity-90" onClick={() => setDialog("close")}>
          Close case
        </button>
      </div>

      {dialog === "classify" ? (
        <Modal title="Classify case" onClose={reset}>
          <p className="mt-1 font-mono text-xs text-muted">{caseCode}</p>
          <form
            className="mt-4 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (choice) send(() => classifyCaseAction({ caseId, classification: choice, note }));
            }}
          >
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-ink">Classification</legend>
              {FRAUD_CLASSIFICATIONS.filter((value) => value !== "suspicious").map((value) => (
                <Choice key={value} checked={choice === value} onChange={() => setChoice(value)} label={CLASSIFICATION_LABEL[value]} help={CLASSIFICATION_HELP[value]} />
              ))}
              <Choice checked={choice === "needs_more_data"} onChange={() => setChoice("needs_more_data")} label="Needs more data" help="Keep the case open and collect more evidence" />
            </fieldset>
            <label className="block">
              <span className="text-sm font-medium text-ink">
                Notes explaining the decision <span className="font-normal text-muted">(optional)</span>
              </span>
              <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={1000} placeholder="Explain why you chose this classification" className={field} />
            </label>
            <Error message={error} />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={reset} className={cancel}>
                Cancel
              </button>
              <button type="submit" disabled={pending || !choice} className={primary}>
                {pending ? "Saving…" : "Save classification"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {dialog === "escalate" ? (
        <Modal title={awaiting ? "Send follow-up" : "Escalate to manufacturer"} onClose={reset}>
          <p className="mt-1 font-mono text-xs text-muted">{caseCode}</p>
          <form
            className="mt-4 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              send(() => escalateCaseAction({ caseId, message, includeScans: scans, includeReports: reports }));
            }}
          >
            {awaiting && escalatedAt ? (
              <div className="rounded-xl border border-warn/30 bg-warn-soft p-3.5 text-sm text-warn">
                <p className="font-medium">Awaiting manufacturer response</p>
                <p className="mt-0.5">Sent {formatDate(escalatedAt)}. No reply recorded. Sending again adds a follow-up to the same record.</p>
              </div>
            ) : null}
            <div>
              <p className="text-sm font-medium text-ink">Manufacturer</p>
              <p className="mt-1.5 rounded-xl border border-line bg-pill px-3.5 py-2.5 text-sm text-ink">{manufacturerName}</p>
            </div>
            <label className="block">
              <span className="text-sm font-medium text-ink">Explanation of suspected fraud</span>
              <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={4} maxLength={1000} required placeholder="Describe what was found and why it looks counterfeit" className={field} />
            </label>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-ink">Attach evidence</legend>
              <Choice type="checkbox" checked={scans} onChange={() => setScans((v) => !v)} label="Scan records" help={`${scanCount} ${scanCount === 1 ? "scan" : "scans"} of this batch`} />
              <Choice type="checkbox" checked={false} onChange={() => {}} disabled label="Photos and evidence" help="Not connected yet" />
              <Choice type="checkbox" checked={reports} onChange={() => setReports((v) => !v)} label="Consumer complaints" help={`${reportCount} ${reportCount === 1 ? "report" : "reports"}`} />
            </fieldset>
            <p className="text-xs text-muted">The manufacturer is not told automatically yet. This records the step on the case, so contact them yourself.</p>
            <Error message={error} />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={reset} className={cancel}>
                Cancel
              </button>
              <button type="submit" disabled={pending || message.trim().length < 3} className={primary}>
                {pending ? "Saving…" : awaiting ? "Send follow-up" : "Escalate"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {dialog === "close" ? (
        <Modal title="Close case" onClose={reset}>
          <p className="mt-1 font-mono text-xs text-muted">{caseCode}</p>
          <form
            className="mt-4 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (finalClass) send(() => closeCaseAction({ caseId, classification: finalClass, summary, resolution }));
            }}
          >
            <label className="block">
              <span className="text-sm font-medium text-ink">Final classification</span>
              <select value={finalClass} onChange={(event) => setFinalClass(event.target.value as FraudClassification | "")} required className={`${field} h-11 bg-white py-0`}>
                <option value="">Choose a classification</option>
                {FRAUD_CLASSIFICATIONS.map((value) => (
                  <option key={value} value={value}>
                    {CLASSIFICATION_LABEL[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">Investigation summary</span>
              <textarea value={summary} onChange={(event) => setSummary(event.target.value)} rows={3} maxLength={1000} required className={field} />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-ink">
                Resolution notes <span className="font-normal text-muted">(optional)</span>
              </span>
              <textarea value={resolution} onChange={(event) => setResolution(event.target.value)} rows={3} maxLength={1000} className={field} />
            </label>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-ink">Actions taken</legend>
              <Choice type="checkbox" checked={false} onChange={() => {}} disabled label="Flag product or batch" help="Not connected yet" />
              <Choice type="checkbox" checked={false} onChange={() => {}} disabled label="Initiate authorised recall action" help="Not connected yet" />
              <Choice type="checkbox" checked={false} onChange={() => {}} disabled label="Suspend account" help="Not connected yet. Only where permitted for your role." />
            </fieldset>
            <p className="text-xs text-muted">The final decision is recorded on the case and in its activity.</p>
            <Error message={error} />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={reset} className={cancel}>
                Cancel
              </button>
              <button type="submit" disabled={pending || !finalClass || summary.trim().length < 3} className="h-11 rounded-xl bg-danger px-5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                {pending ? "Saving…" : "Close case"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
