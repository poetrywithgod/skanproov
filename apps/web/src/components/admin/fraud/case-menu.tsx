"use client";

import { useEffect, useRef, useState } from "react";
import { caseCode, type FraudSeverity, type StaffMember } from "@/lib/admin/fraud-shared";
import { AssignDialog } from "./assign-dialog";
import { SeverityDialog } from "./severity-dialog";

/** The "..." menu on the Case information card: assign or reassign the analyst, and update the severity. */
export function CaseMenu({ caseId, caseNo, severity, analystId, staff }: { caseId: string; caseNo: number; severity: FraudSeverity; analystId: string | null; staff: StaffMember[] }) {
  const [menu, setMenu] = useState(false);
  const [dialog, setDialog] = useState<"assign" | "severity" | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const code = caseCode(caseNo);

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
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setMenu((v) => !v)}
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
          <button type="button" role="menuitem" className={item} onClick={() => { setMenu(false); setDialog("assign"); }}>
            {analystId ? "Reassign Analyst" : "Assign Analyst"}
          </button>
          <button type="button" role="menuitem" className={item} onClick={() => { setMenu(false); setDialog("severity"); }}>
            Update Severity
          </button>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setMenu(false);
              const box = document.getElementById("new-note-text");
              box?.scrollIntoView({ behavior: "smooth", block: "center" });
              box?.focus({ preventScroll: true });
            }}
          >
            Add Investigation Note
          </button>
        </div>
      ) : null}
      {dialog === "assign" ? <AssignDialog caseId={caseId} caseCode={code} staff={staff} currentId={analystId} onClose={() => setDialog(null)} /> : null}
      {dialog === "severity" ? <SeverityDialog caseId={caseId} caseCode={code} current={severity} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
