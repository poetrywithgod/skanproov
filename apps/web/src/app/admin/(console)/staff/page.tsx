import type { Metadata } from "next";
import Link from "next/link";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { ShieldIcon, UserIcon, UserOffIcon, UserPlusIcon } from "@/components/admin/icons";
import { AddStaffButton } from "@/components/admin/staff/add-button";
import { Avatar, MfaBadge, RoleBadge, StaffStatusBadge } from "@/components/admin/staff/badges";
import { RequestsPanel } from "@/components/admin/staff/requests-panel";
import { StaffRowActions } from "@/components/admin/staff/row-actions";
import { getChangeRequests, getStaffList, getStaffSummary, initialsOf, lastLoginLabel, STAFF_PAGE_SIZE } from "@/lib/admin/staff";
import { site } from "@/lib/site";
import { requireUser } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Staff & Permissions", robots: { index: false, follow: false } };

type SearchParams = { page?: string; view?: string };

function Tile({ label, value, tone, icon, href }: { label: string; value: number; tone: "green" | "amber" | "red" | "purple"; icon: React.ReactNode; href?: string }) {
  const chip = { green: "bg-retail-soft text-retail-dark", amber: "bg-amber-50 text-amber-700", red: "bg-danger-soft text-danger", purple: "bg-violet-50 text-violet-700" }[tone];
  const body = (
    <>
      <span className={`grid size-9 place-items-center rounded-lg ${chip}`}>{icon}</span>
      <p className="mt-3 text-[17px] text-body">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-ink">{value}</p>
    </>
  );
  const cls = "block rounded-2xl border border-line bg-white p-5";
  return href ? (
    <Link href={href} className={`${cls} hover:bg-pill/60 focus-visible:outline-2 focus-visible:outline-retail`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export default async function StaffPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const showRequests = sp.view === "requests";

  const [me, summary, { rows, total }, requests] = await Promise.all([requireUser(), getStaffSummary(), getStaffList(page), showRequests ? getChangeRequests() : Promise.resolve([])]);
  const pages = Math.max(1, Math.ceil(total / STAFF_PAGE_SIZE));
  const href = (p: number) => (p > 1 ? `${site.admin.staff}?page=${p}` : site.admin.staff);

  return (
    <>
      <AdminTopBar title="Staff & Permissions" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-semibold tracking-tight text-ink">Staff &amp; Permissions</h1>
            <p className="mt-2 text-[15px] text-body">Manage staff accounts, roles and access to SKANPROOV</p>
          </div>
          <AddStaffButton />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Tile label="Active Staff" value={summary.active} tone="green" icon={<UserIcon />} />
          <Tile label="Pending Invitation" value={summary.pendingInvitations} tone="amber" icon={<UserPlusIcon />} />
          <Tile label="Suspended" value={summary.suspended} tone="red" icon={<UserOffIcon />} />
          <Tile label="Permission Request" value={summary.permissionRequests} tone="purple" icon={<ShieldIcon />} href={showRequests ? site.admin.staff : `${site.admin.staff}?view=requests`} />
        </div>

        {showRequests ? <RequestsPanel requests={requests} meId={me.id} /> : null}

        <section className="rounded-2xl border border-line bg-white" aria-labelledby="members">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
            <h2 id="members" className="text-base font-semibold tracking-normal text-ink">
              Staff members
            </h2>
            <p className="text-sm text-muted">
              {summary.topAdmins} active Super {summary.topAdmins === 1 ? "Admin" : "Admins"} · the last one can&apos;t be removed
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-y border-line bg-surface-soft text-[13px] text-muted">
                  <th className="px-5 py-3 font-medium">Staff member</th>
                  <th className="px-3 py-3 font-medium">Role</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">MFA</th>
                  <th className="px-3 py-3 font-medium">Last login</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={`${row.kind}-${row.id}`} className="border-b border-row-line last:border-0">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar initials={initialsOf(row.name)} />
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">
                            {row.name}
                            {row.isMe ? <span className="ml-1.5 text-[13px] font-normal text-muted">(you)</span> : null}
                          </p>
                          <p className="truncate text-[13px] text-muted">{row.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-ink">{row.role === "super_admin" ? "Super Admin" : <RoleBadge role={row.role} />}</td>
                    <td className="px-3 py-4">
                      <StaffStatusBadge status={row.status} />
                    </td>
                    <td className="px-3 py-4">
                      <MfaBadge on={row.mfa} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-body">{lastLoginLabel(row.lastLogin)}</td>
                    <td className="px-5 py-4">
                      <StaffRowActions row={row} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-sm text-body">
            <p>
              Showing {rows.length} of {total.toLocaleString("en-NG")} · invitations are listed after members
            </p>
            <div className="flex gap-2">
              {page > 1 ? (
                <Link href={href(page - 1)} className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-retail-dark hover:bg-pill">
                  Previous
                </Link>
              ) : (
                <span className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-muted/60">Previous</span>
              )}
              {page < pages ? (
                <Link href={href(page + 1)} className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-retail-dark hover:bg-pill">
                  Next
                </Link>
              ) : (
                <span className="rounded-lg border border-line px-3.5 py-1.5 font-medium text-muted/60">Next</span>
              )}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
