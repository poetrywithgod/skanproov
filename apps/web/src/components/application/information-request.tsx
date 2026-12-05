"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { respondToInformationRequestAction } from "@/app/respond-actions";

/** What SKANPROOV asked for, and a box to answer. Used on the manufacturer and retailer application screens. */
export function InformationRequest({ request }: { request: string }) {
  const router = useRouter();
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="rounded-xl border border-line bg-white p-5"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          const result = await respondToInformationRequestAction({ response });
          if (!result.ok) return setError(result.message);
          router.refresh();
        });
      }}
    >
      <h2 className="text-base font-semibold tracking-tight text-ink">We need a little more from you</h2>
      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-body">{request}</p>
      <label className="mt-4 block">
        <span className="text-sm font-medium text-ink">Your answer</span>
        <textarea
          value={response}
          onChange={(event) => setResponse(event.target.value)}
          rows={4}
          maxLength={1500}
          required
          className="mt-1.5 w-full rounded-xl border border-field-border px-3.5 py-2.5 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brand"
        />
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending || response.trim().length < 3} className="mt-4 h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50">
        {pending ? "Sending…" : "Send answer"}
      </button>
    </form>
  );
}
