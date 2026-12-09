"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { caseCode, type FraudCaseRow, type StaffMember } from "@/lib/admin/fraud-shared";
import { site } from "@/lib/site";
import { AssignDialog } from "./assign-dialog";
import { SeverityDialog } from "./severity-dialog";

/** The buttons at the end of a case row: Investigate or Assign, and the "..." menu. */
export function CaseActions({ row, staff }: { row: FraudCaseRow; staff: StaffMember[] }) {
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<"assign" | "severity" | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const resolved = row.status === "resolved";
  const href = `${site.admin.fraud}/${row.id}`;
  const code = caseCode(row.caseNo);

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

  return (
    <div className="flex items-center justify-end gap-2">
      {resolved ? null : row.analystId ? (
        <Link href={href} className="inline-flex h-9 items-center rounded-lg border border-retail px-4 text-sm font-medium text-retail hover:bg-retail-soft">
          Investigate
        </Link>
      ) : (
        <button type="button" onClick={() => setDialog("assign")} className="h-9 rounded-lg bg-retail px-4 text-sm font-medium text-white hover:bg-retail-dark">
          Assign
        </button>
      )}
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
          <div role="menu" className="absolute right-0 top-10 z-20 w-48 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg">
            <Link role="menuitem" href={href} className={item}>
              Open Case
            </Link>
            {resolved ? null : (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => {
                    setMenu(false);
                    setDialog("assign");
                  }}
                >
                  {row.analystId ? "Reassign Analyst" : "Assign Analyst"}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => {
                    setMenu(false);
                    setDialog("severity");
                  }}
                >
                  Update Severity
                </button>
              </>
            )}
          </div>
        ) : null}
      </div>
      {dialog === "assign" ? <AssignDialog caseId={row.id} caseCode={code} staff={staff} currentId={row.analystId} onClose={() => setDialog(null)} /> : null}
      {dialog === "severity" ? <SeverityDialog caseId={row.id} caseCode={code} current={row.severity} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
