import type { ReactNode } from "react";
import { requireArea } from "@/lib/admin/staff";

/** Only roles that include this screen can open it. */
export default async function Layout({ children }: { children: ReactNode }) {
  await requireArea("applications");
  return children;
}
