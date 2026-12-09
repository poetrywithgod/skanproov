"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addNoteAction } from "@/app/admin/actions";

const KINDS = [
  { id: "observation", label: "Observation" },
  { id: "evidence", label: "Evidence collected" },
  { id: "action", label: "Action taken" },
] as const;

/** "New note" at the foot of Investigation notes. */
export function NoteForm({ caseId }: { caseId: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("observation");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      id="new-note" className="mt-5 scroll-mt-24 rounded-xl border border-line bg-surface-soft p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          const result = await addNoteAction({ caseId, kind, body });
          if (!result.ok) return setError(result.message);
          setBody("");
          router.refresh();
        });
      }}
    >
      <p className="text-sm font-medium text-ink">New note</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Note type">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            aria-pressed={kind === k.id}
            onClick={() => setKind(k.id)}
            className={`rounded-full border px-3 py-1 text-[13px] ${kind === k.id ? "border-retail bg-retail-soft text-retail-dark" : "border-line bg-white text-body hover:bg-pill"}`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={3}
        maxLength={2000}
        id="new-note-text"
        aria-label="Note"
        placeholder="Add an observation, evidence or action taken"
        className="mt-3 w-full rounded-xl border border-field-border bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-field-placeholder focus-visible:outline-2 focus-visible:outline-retail"
      />
      {error ? (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex justify-end">
        <button type="submit" disabled={pending || body.trim().length === 0} className="h-10 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark disabled:cursor-not-allowed disabled:opacity-50">
          {pending ? "Saving…" : "Add note"}
        </button>
      </div>
    </form>
  );
}
