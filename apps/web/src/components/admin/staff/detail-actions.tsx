"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { StaffDetail } from "@/lib/admin/staff-shared";
import { site } from "@/lib/site";
import { ConfirmDialog, RoleDialog, SuspendDialog } from "./dialogs";
import { DotsMenu, menuItemDanger } from "./menu";

/** Role & permissions, Suspend (or Reinstate) and the "..." menu on a staff member's page. */
export function StaffDetailActions({ member }: { member: StaffDetail }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"role" | "suspend" | "reinstate" | "remove" | null>(null);
  const close = () => setDialog(null);
  const suspended = member.status === "suspended";
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => setDialog("role")} className="h-10 rounded-lg border border-line bg-white px-4 text-sm font-medium text-retail-dark hover:bg-pill">
        Role &amp; permissions
      </button>
      {member.isMe ? null : (
        <>
          <button
            type="button"
            onClick={() => setDialog(suspended ? "reinstate" : "suspend")}
            className={`h-10 rounded-lg border px-4 text-sm font-medium ${suspended ? "border-retail text-retail-dark hover:bg-retail-soft" : "border-[#e8b4a8] bg-white text-[#b3321b] hover:bg-danger-soft"}`}
          >
            {suspended ? "Reinstate" : "Suspend"}
          </button>
          <DotsMenu label={`More actions for ${member.name}`}>
            {(closeMenu) => (
              <button
                type="button"
                role="menuitem"
                className={menuItemDanger}
                onClick={() => {
                  closeMenu();
                  setDialog("remove");
                }}
              >
                Remove access
              </button>
            )}
          </DotsMenu>
        </>
      )}
      {dialog === "role" ? <RoleDialog id={member.id} name={member.name} current={member.role} onClose={close} /> : null}
      {dialog === "suspend" ? <SuspendDialog id={member.id} name={member.name} onClose={close} /> : null}
      {dialog === "reinstate" ? <ConfirmDialog kind="reinstate" id={member.id} name={member.name} onClose={close} /> : null}
      {dialog === "remove" ? <ConfirmDialog kind="remove" id={member.id} name={member.name} onClose={close} onDone={() => router.replace(site.admin.staff)} /> : null}
    </div>
  );
}
