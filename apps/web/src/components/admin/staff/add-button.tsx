"use client";

import { useState } from "react";
import { UserPlusIcon } from "@/components/admin/icons";
import { AddStaffDialog } from "./dialogs";

export function AddStaffButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-11 items-center gap-2 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark">
        <UserPlusIcon className="size-[18px]" />
        Add staff member
      </button>
      {open ? <AddStaffDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}
