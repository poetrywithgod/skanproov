"use client";

import { FRAUD_CLASSIFICATIONS, type FraudClassification } from "@skanproov/validation";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addNoteAction, classifyCaseAction, closeCaseAction, setStatusAction, type AdminActionResult } from "@/app/admin/actions";
import { CLASSIFICATION_LABEL, type FraudStatus } from "@/lib/admin/fraud-shared";
import { Modal } from "./modal";

type Props = { caseId: string; status: FraudStatus; classification: FraudClassification | null };

const secondary = "h-10 rounded-xl border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-pill disabled:opacity-50";
const primary = "h-11 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark disabled:cursor-not-allowed disabled:opacity-50";
const cancel = "h-11 rounded-xl border border-line px-5 text-sm font-medium text-ink hover:bg-pill";
const area =
  "mt-1.5 w-full rounded-xl border border-field-border px-3.5 py-2.5 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail";

/** Classify, escalate, change status, close, and add notes for one open case. */
export function WorkPanel({ caseId, status, classification }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"escalate" | "close" | null>(null);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [noteKind, setNoteKind] = useState<"observation" | "evidence" | "action">("observation");

  const send = (call: () => Promise<AdminActionResult>, done?: () => void) => {
    setError(null);
    start(async () => {
      const result = await call();
      if (!result.ok) return setError(result.message);
      done?.();
      router.refresh();
    });
  };
  const closeDialog = () => {
    setDialog(null);
    setText("");
    setError(null);
  };

  return (
    <section className="space-y-5 rounded-2xl border border-line bg-white p-5">
      <div>
        <h2 className="text-base font-semibold tracking-normal text-ink">Classification</h2>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Classification">
          {FRAUD_CLASSIFICATIONS.map((value) => (
            <button
              key={value}
              type="button"
              disabled={pending}
              aria-pressed={classification === value}
              onClick={() => send(() => classifyCaseAction({ caseId, classification: value }))}
              className={`h-10 rounded-xl border px-4 text-sm font-medium disabled:opacity-50 ${classification === value ? "border-retail bg-retail-soft text-retail-dark" : "border-line bg-white text-ink hover:bg-pill"}`}
            >
              {CLASSIFICATION_LABEL[value]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-row-line pt-5">
        {status !== "awaiting_manufacturer" ? (
          <button type="button" className={secondary} onClick={() => setDialog("escalate")}>
            Escalate to manufacturer
          </button>
        ) : null}
        {status !== "needs_more_data" ? (
          <button type="button" disabled={pending} className={secondary} onClick={() => send(() => setStatusAction({ caseId, status: "needs_more_data", message: "" }))}>
            Needs more data
          </button>
        ) : null}
        {status !== "under_investigation" ? (
          <button type="button" disabled={pending} className={secondary} onClick={() => send(() => setStatusAction({ caseId, status: "under_investigation", message: "" }))}>
            Resume investigation
          </button>
        ) : null}
        <button type="button" className="h-10 rounded-xl bg-retail px-4 text-sm font-medium text-white hover:bg-retail-dark" onClick={() => setDialog("close")}>
          Close case
        </button>
      </div>

      <form
        className="border-t border-row-line pt-5"
        onSubmit={(event) => {
          event.preventDefault();
          send(() => addNoteAction({ caseId, kind: noteKind, body: note }), () => setNote(""));
        }}
      >
        <label className="block">
          <span className="text-sm font-medium text-ink">Add a note</span>
          <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={2000} placeholder="What did you find or do?" className={area} />
        </label>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <select
            aria-label="Note type"
            value={noteKind}
            onChange={(event) => setNoteKind(event.target.value as typeof noteKind)}
            className="h-10 rounded-xl border border-field-border bg-white px-3 text-sm text-ink"
          >
            <option value="observation">Observation</option>
            <option value="evidence">Evidence</option>
            <option value="action">Action taken</option>
          </select>
          <button type="submit" disabled={pending || note.trim().length === 0} className={primary}>
            Add note
          </button>
        </div>
      </form>

      {error && !dialog ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      {dialog ? (
        <Modal title={dialog === "escalate" ? "Escalate to manufacturer" : "Close case"} onClose={closeDialog}>
          <p className="mt-1 text-sm text-body">
            {dialog === "escalate"
              ? "The case moves to Awaiting manufacturer and your message is kept on it. The manufacturer is not notified automatically yet, so contact them yourself."
              : classification
                ? "The case is marked resolved and your summary is kept on it."
                : "Classify the case first, then close it."}
          </p>
          <form
            className="mt-4 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              send(
                () => (dialog === "escalate" ? setStatusAction({ caseId, status: "awaiting_manufacturer", message: text }) : closeCaseAction({ caseId, summary: text })),
                closeDialog,
              );
            }}
          >
            <label className="block">
              <span className="text-sm font-medium text-ink">{dialog === "escalate" ? "Message for the manufacturer" : "Closing summary"}</span>
              <textarea value={text} onChange={(event) => setText(event.target.value)} rows={4} maxLength={1000} required className={area} />
            </label>
            {error ? (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            ) : null}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={closeDialog} className={cancel}>
                Cancel
              </button>
              <button type="submit" disabled={pending || text.trim().length < 3 || (dialog === "close" && !classification)} className={primary}>
                {pending ? "Saving…" : dialog === "escalate" ? "Escalate" : "Close case"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </section>
  );
}
