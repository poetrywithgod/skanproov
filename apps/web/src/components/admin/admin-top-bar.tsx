import { UserMenu } from "@/components/manufacturer/portal/user-menu";
import Link from "next/link";
import { ROLE_LABEL } from "@/lib/admin/access";
import { getUnreadCount } from "@/lib/admin/notifications";
import { getMyRole } from "@/lib/admin/staff";
import { site } from "@/lib/site";
import { requireUser } from "@/lib/supabase/user";
import { BellIcon } from "./icons";

function initials(name: string | null, email: string): string {
  const parts = (name?.trim() || email).split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

/** "Platform Staff" and the screen's name on the left, the person on the right. Every console screen starts with it. */
export async function AdminTopBar({ title }: { title: string }) {
  const user = await requireUser();
  const [role, unread] = await Promise.all([getMyRole(), getUnreadCount()]);
  return (
    <header className="flex h-20 items-center justify-between border-b border-line bg-white px-5 sm:px-8">
      <div>
        <p className="text-[13px] font-medium text-muted">Platform Staff</p>
        <p className="text-xl font-semibold tracking-tight text-ink">{title}</p>
      </div>
      <div className="flex items-center gap-5">
        <Link
          href={site.admin.notifications}
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
          className="relative flex size-10 items-center justify-center rounded-full text-body/70 transition hover:bg-surface-soft hover:text-ink"
        >
          <BellIcon className="size-5" />
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-[18px] text-white">{unread > 99 ? "99+" : unread}</span>
          ) : null}
        </Link>
        <UserMenu name={user.fullName ?? user.email} initials={initials(user.fullName, user.email)} roleLabel={role ? ROLE_LABEL[role] : "Staff"} company="SKANPROOV Platform Staff" />
      </div>
    </header>
  );
}
