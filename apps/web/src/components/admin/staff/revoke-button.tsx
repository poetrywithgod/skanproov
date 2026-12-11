"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { revokeSessionAction } from "@/app/admin/actions";

export function RevokeButton({ userId, sessionId }: { userId: string; sessionId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="text-right">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await revokeSessionAction({ userId, sessionId });
            if (!r.ok) return setError(r.message);
            router.refresh();
          })
        }
        className="h-9 rounded-lg border border-line px-4 text-sm font-medium text-retail-dark hover:bg-pill disabled:opacity-60"
      >
        {pending ? "Revoking…" : "Revoke"}
      </button>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
