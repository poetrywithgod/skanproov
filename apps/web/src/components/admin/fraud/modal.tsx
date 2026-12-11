"use client";

import { useEffect, useId, type ReactNode } from "react";

/** A centred dialog. Closes with Escape or a click outside; the first field is focused by the caller. */
export function Modal({ title, code, tag, wide, onClose, children }: { title: string; code?: string; tag?: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-night/50" tabIndex={-1} />
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className={`relative max-h-[92dvh] w-full ${wide ? "max-w-3xl" : "max-w-lg"} overflow-y-auto rounded-2xl bg-white shadow-xl`}>
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
          <h2 id={titleId} className="text-lg font-semibold tracking-normal text-ink">
            {title}
          </h2>
          <div className="flex items-center gap-3">
            {code ? <span className="font-mono text-[13px] text-muted">{code}</span> : null}
            {tag ? <span className="text-[13px] text-muted">{tag}</span> : null}
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg text-body hover:bg-pill focus-visible:outline-2 focus-visible:outline-retail">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </div>
        <div className="px-6 pb-6 pt-4">{children}</div>
      </div>
    </div>
  );
}
