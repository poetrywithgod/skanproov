import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { LaptopIcon, PhoneIcon } from "@/components/admin/icons";
import { Avatar, MfaBadge, RoleBadge, StaffStatusBadge } from "@/components/admin/staff/badges";
import { StaffDetailActions } from "@/components/admin/staff/detail-actions";
import { RevokeButton } from "@/components/admin/staff/revoke-button";
import { formatNoteDate, timeAgo } from "@/lib/admin/format";
import { ROLE_LABEL } from "@/lib/admin/access";
import { deviceLabel, getStaffDetail, initialsOf, lastLoginLabel } from "@/lib/admin/staff";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Staff member", robots: { index: false, follow: false } };

const card = "rounded-2xl border border-line bg-white";
const cardHead = "border-b border-line px-5 py-4 text-base font-semibold tracking-normal text-ink";
const DOT = { green: "bg-retail", amber: "bg-[#d99a1c]", blue: "bg-[#2347a8]", grey: "bg-line-strong" } as const;

function Field({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{name}</dt>
      <dd className="mt-0.5 text-[15px] font-medium text-ink">{children}</dd>
    </div>
  );
}

export default async function StaffMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const member = await getStaffDetail(id);
  if (!member) notFound();

  return (
    <>
      <AdminTopBar title="Staff & Permissions" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <nav aria-label="Breadcrumb" className="text-sm text-muted">
              <Link href={site.admin.staff} className="hover:underline">
                Staff &amp; Permissions
              </Link>
              <span aria-hidden="true"> › </span>
              <span className="text-body">{member.name}</span>
            </nav>
            <div className="mt-2 flex items-center gap-3">
              <Avatar initials={initialsOf(member.name)} size="lg" />
              <h1 className="text-[28px] font-semibold tracking-tight text-ink">{member.name}</h1>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <RoleBadge role={member.role} />
              <StaffStatusBadge status={member.status} />
              <MfaBadge on={member.mfa} label={member.mfa ? "MFA" : "MFA not set up"} />
            </div>
          </div>
          <StaffDetailActions member={member} />
        </div>

        {member.pendingRequest ? (
          <p role="status" className="rounded-xl border border-[#cfd9f3] bg-[#eaf0fb] px-4 py-3 text-sm text-[#1e3a9a]">
            A change to <strong>{ROLE_LABEL[member.pendingRequest.role]}</strong> is waiting for another Super Admin to approve it
            {member.pendingRequest.reason ? ` (“${member.pendingRequest.reason}”)` : ""}. See{" "}
            <Link href={`${site.admin.staff}?view=requests`} className="font-semibold underline">
              Waiting for approval
            </Link>
            .
          </p>
        ) : null}
        {member.status === "suspended" && member.suspendedReason ? (
          <p role="status" className="rounded-xl border border-[#f0cfc7] bg-danger-soft px-4 py-3 text-sm text-danger">
            Suspended: {member.suspendedReason}
          </p>
        ) : null}

        <div className="grid items-start gap-6 xl:grid-cols-[3fr_2fr]">
          <div className="space-y-6">
            <section className={card} aria-labelledby="details">
              <h2 id="details" className={cardHead}>
                Staff details
              </h2>
              <dl className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2">
                <Field name="Email address">{member.email}</Field>
                <Field name="Assigned role">{ROLE_LABEL[member.role]}</Field>
                <Field name="Account status">{member.status === "active" ? "Active" : "Suspended"}</Field>
                <Field name="MFA status">{member.mfa ? "Enabled" : "Not set up"}</Field>
                <Field name="Date added">{new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }).format(new Date(member.addedAt))}</Field>
                <Field name="Last login">{lastLoginLabel(member.lastLogin)}</Field>
                {member.department ? <Field name="Department">{member.department}</Field> : null}
              </dl>
            </section>

            <section className={card} aria-labelledby="sessions">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <h2 id="sessions" className="text-base font-semibold tracking-normal text-ink">
                  Active sessions
                </h2>
                <span className="text-sm text-muted">
                  {member.sessions.length} {member.sessions.length === 1 ? "device" : "devices"}
                </span>
              </div>
              {member.sessions.length === 0 ? (
                <p className="px-5 py-8 text-sm text-muted">No signed-in devices.</p>
              ) : (
                <ul className="divide-y divide-row-line">
                  {member.sessions.map((s) => {
                    const d = deviceLabel(s.userAgent);
                    const Icon = d.mobile ? PhoneIcon : LaptopIcon;
                    const recent = Date.now() - new Date(s.updatedAt).getTime() < 5 * 60_000;
                    return (
                      <li key={s.id} className="flex items-center justify-between gap-4 px-5 py-4">
                        <div className="flex min-w-0 items-center gap-4">
                          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-pill text-body">
                            <Icon className="size-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[15px] font-medium text-ink">{d.name}</p>
                            <p className="text-[13px] text-muted">{recent ? "Active now" : `Last active ${timeAgo(s.updatedAt)}`}</p>
                          </div>
                        </div>
                        {member.isMe ? null : <RevokeButton userId={member.id} sessionId={s.id} />}
                      </li>
                    );
                  })}
                </ul>
              )}
              {/* DEFERRED(D44): the design shows a city under each device. Supabase does not give us a location for a session. */}
              {member.sessions.length > 0 && !member.isMe ? <p className="border-t border-line px-5 py-3 text-xs text-muted">Revoking signs the device out within the hour at the latest.</p> : null}
            </section>
          </div>

          <section className={card} aria-labelledby="activity">
            <h2 id="activity" className={cardHead}>
              Recent administrative activity
            </h2>
            {member.activity.length === 0 ? (
              <p className="px-5 py-8 text-sm text-muted">No activity yet.</p>
            ) : (
              <ol className="relative m-5 space-y-5 before:absolute before:bottom-2 before:left-[4px] before:top-2 before:w-px before:bg-line">
                {member.activity.slice(0, 8).map((a, i) => (
                  <li key={`${a.at}-${i}`} className="relative pl-7">
                    <span aria-hidden="true" className={`absolute left-0 top-1.5 size-[9px] rounded-full ${DOT[a.tone]}`} />
                    <p className="text-[13px] text-muted">{formatNoteDate(a.at)}</p>
                    <p className="mt-0.5 text-sm text-ink">{a.text}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
