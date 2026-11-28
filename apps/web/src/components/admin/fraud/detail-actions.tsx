"use client";

import { useState } from "react";
import { caseCode, type FraudSeverity, type StaffMember } from "@/lib/admin/fraud-shared";
import { AssignDialog } from "./assign-dialog";
import { SeverityDialog } from "./severity-dialog";

export function DetailActions({
  caseId,
  caseNo,
  severity,
  analystId,
  staff,
}: {
  caseId: string;
  caseNo: number;
  severity: FraudSeverity;
  analystId: string | null;
  staff: StaffMember[];
}) {
  const [dialog, setDialog] = useState<"assign" | "severity" | null>(null);
  const code = caseCode(caseNo);
  const button = "h-10 rounded-xl border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-pill";
  return (
    <div className="flex flex-wrap gap-3">
      <button type="button" onClick={() => setDialog("assign")} className={button}>
        {analystId ? "Reassign analyst" : "Assign analyst"}
      </button>
      <button type="button" onClick={() => setDialog("severity")} className={button}>
        Update severity
      </button>
      {dialog === "assign" ? <AssignDialog caseId={caseId} caseCode={code} staff={staff} currentId={analystId} onClose={() => setDialog(null)} /> : null}
      {dialog === "severity" ? <SeverityDialog caseId={caseId} caseCode={code} current={severity} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
