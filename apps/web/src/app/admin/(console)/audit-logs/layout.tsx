import type { ReactNode } from "react";
import { requireArea } from "@/lib/admin/staff";

/** Only Super Admins can open the audit log. */
export default async function Layout({ children }: { children: ReactNode }) {
  await requireArea("audit");
  return children;
}
