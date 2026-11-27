import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { site } from "@/lib/site";
import { requireUser } from "@/lib/supabase/user";

/**
 * Frame for the Super Admin console. Only Super Admin accounts get in; anyone else is sent to the
 * home screen, which takes them to their own app. This is not the only guard: every screen's data
 * is also limited in the database (see supabase/README.md).
 */
export default async function AdminConsoleLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  if (user.accountType !== "super_admin") redirect(site.links.home);
  return <AdminShell>{children}</AdminShell>;
}
