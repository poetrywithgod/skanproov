import { UserMenu } from "@/components/manufacturer/portal/user-menu";
import { ROLE_LABEL } from "@/lib/admin/access";
import { getMyRole } from "@/lib/admin/staff";
import { requireUser } from "@/lib/supabase/user";
import { BellIcon } from "./icons";

function initials(name: string | null, email: string): string {
  const parts = (name?.trim() || email).split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

/** "Platform Staff" and the screen's name on the left, the person on the right. Every console screen starts with it. */
export async function AdminTopBar({ title }: { title: string }) {
  const user = await requireUser();
  const role = await getMyRole();
  return (
    <header className="flex h-20 items-center justify-between border-b border-line bg-white px-5 sm:px-8">
      <div>
        <p className="text-[13px] font-medium text-muted">Platform Staff</p>
        <p className="text-xl font-semibold tracking-tight text-ink">{title}</p>
      </div>
      <div className="flex items-center gap-5">
        {/* DEFERRED(D29): the bell opens Notifications once that screen exists. */}
        <span aria-hidden="true" className="relative flex size-10 items-center justify-center rounded-full text-body/60">
          <BellIcon className="size-5" />
        </span>
        <UserMenu name={user.fullName ?? user.email} initials={initials(user.fullName, user.email)} roleLabel={role ? ROLE_LABEL[role] : "Staff"} company="SKANPROOV Platform Staff" />
      </div>
    </header>
  );
}
