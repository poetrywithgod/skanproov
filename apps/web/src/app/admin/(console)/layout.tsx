import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { SuspendedNotice } from "@/components/admin/staff/suspended-notice";
import { getMyRole } from "@/lib/admin/staff";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/supabase/user";

/**
 * Frame for the Super Admin console. Only staff accounts get in; anyone else is sent to the home
 * screen, which takes them to their own app. A person invited as staff becomes staff the first time
 * they open the console with the invited e-mail. This is not the only guard: every screen's data is
 * also limited in the database (see supabase/README.md).
 */
export default async function AdminConsoleLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  if (user.accountType !== "super_admin") {
    const supabase = await createClient();
    const { data: claimed } = await supabase.rpc("claim_staff_invitation");
    redirect(claimed ? site.admin.home : site.links.home);
  }
  const role = await getMyRole();
  if (!role) return <SuspendedNotice />;
  return <AdminShell role={role}>{children}</AdminShell>;
}
