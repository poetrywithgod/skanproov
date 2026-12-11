"use client";

import Link from "next/link";
import { useState } from "react";
import type { StaffRow } from "@/lib/admin/staff-shared";
import { site } from "@/lib/site";
import { ConfirmDialog, RoleDialog, SuspendDialog } from "./dialogs";
import { DotsMenu, menuItem, menuItemDanger } from "./menu";

type Dialog = "role" | "suspend" | "reinstate" | "remove" | "cancel_invitation" | null;

/** View and the "..." menu at the end of a staff row. */
export function StaffRowActions({ row }: { row: StaffRow }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);
  const invitation = row.kind === "invitation";
  const suspended = row.status === "suspended";

  return (
    <div className="flex items-center justify-end gap-2">
      {invitation ? null : (
        <Link href={`${site.admin.staff}/${row.id}`} className="inline-flex h-9 items-center rounded-lg border border-line px-4 text-sm font-medium text-retail-dark hover:bg-pill">
          View
        </Link>
      )}
      <DotsMenu label={`More actions for ${row.name}`}>
        {(closeMenu) => {
          const open = (d: Dialog) => () => {
            closeMenu();
            setDialog(d);
          };
          return invitation ? (
            <button type="button" role="menuitem" className={menuItemDanger} onClick={open("cancel_invitation")}>
              Cancel invitation
            </button>
          ) : (
            <>
              <button type="button" role="menuitem" className={menuItem} onClick={open("role")}>
                Manage permissions
              </button>
              {row.isMe ? null : (
                <button type="button" role="menuitem" className={menuItem} onClick={open(suspended ? "reinstate" : "suspend")}>
                  {suspended ? "Reinstate account" : "Suspend account"}
                </button>
              )}
              {row.isMe ? null : (
                <button type="button" role="menuitem" className={menuItemDanger} onClick={open("remove")}>
                  Remove access
                </button>
              )}
            </>
          );
        }}
      </DotsMenu>
      {dialog === "role" ? <RoleDialog id={row.id} name={row.name} current={row.role} onClose={close} /> : null}
      {dialog === "suspend" ? <SuspendDialog id={row.id} name={row.name} onClose={close} /> : null}
      {dialog === "reinstate" || dialog === "remove" || dialog === "cancel_invitation" ? <ConfirmDialog kind={dialog} id={row.id} name={row.name} onClose={close} /> : null}
    </div>
  );
}
