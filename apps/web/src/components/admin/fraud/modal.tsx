"use client";

import { useEffect, useId, type ReactNode } from "react";

/** A centred dialog. Closes with Escape or a click outside; the first field is focused by the caller. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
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
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h2 id={titleId} className="text-lg font-semibold tracking-normal text-ink">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
