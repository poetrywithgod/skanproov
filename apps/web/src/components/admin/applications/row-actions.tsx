"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { applicationCode, daysWaiting, TARGET_DAYS, type ApplicationRow } from "@/lib/admin/applications-shared";
import { site } from "@/lib/site";
import { ReviewDialog, type ReviewDialogKind } from "./review-dialogs";

/** "Review" and the "..." menu at the end of a row. */
export function ApplicationRowActions({ row }: { row: ApplicationRow }) {
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<ReviewDialogKind | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const href = `${site.admin.applications}/${row.kind}/${row.id}`;
  const code = applicationCode(row.appNo);
  const open = row.status === "pending" || row.status === "awaiting_information";
  const overdue = open && daysWaiting(row.submittedAt) > TARGET_DAYS;

  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !ref.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);

  const item = "block w-full px-4 py-2.5 text-left text-sm text-ink hover:bg-pill";
  const pick = (kind: ReviewDialogKind) => {
    setMenu(false);
    setDialog(kind);
  };

  return (
    <div className="flex items-center justify-end gap-2">
      <Link
        href={href}
        className={`inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium ${overdue ? "bg-retail text-white hover:bg-retail-dark" : "border border-retail text-retail hover:bg-retail-soft"}`}
      >
        {open ? "Review" : "View"}
      </Link>
      {open ? (
        <div ref={ref} className="relative">
          <button
            type="button"
            onClick={() => setMenu((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={menu}
            aria-label={`More actions for ${code}`}
            className="grid size-9 place-items-center rounded-lg text-body hover:bg-pill focus-visible:outline-2 focus-visible:outline-retail"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="19" cy="12" r="1.8" />
            </svg>
          </button>
          {menu ? (
            <div role="menu" className="absolute right-0 top-10 z-20 w-52 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg">
              {row.status === "pending" ? (
                <>
                  <button type="button" role="menuitem" className={item} onClick={() => pick("approve")}>
                    Approve
                  </button>
                  <button type="button" role="menuitem" className={item} onClick={() => pick("request_info")}>
                    Request Information
                  </button>
                </>
              ) : null}
              <button type="button" role="menuitem" className={`${item} text-danger`} onClick={() => pick("reject")}>
                Reject
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
      {dialog ? <ReviewDialog kind={row.kind} id={row.id} code={code} name={row.name} dialog={dialog} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
