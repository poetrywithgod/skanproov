import type { Metadata } from "next";
import Link from "next/link";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { StatusBadge } from "@/components/admin/fraud/badges";
import { AlertIcon, ApplicationsIcon, BuildingIcon, CheckCircleIcon, FraudIcon, NoteIcon, ScanIcon, StoreIcon, UserPlusIcon } from "@/components/admin/icons";
import { ScanChart } from "@/components/admin/overview/scan-chart";
import { daysWaiting, getApplications, getApplicationSummary, KIND_LABEL, applicationCode, TARGET_DAYS } from "@/lib/admin/applications";
import { caseCode, getFraudCases, getFraudSummary } from "@/lib/admin/fraud";
import { compactNumber, formatDate, formatLongDate, timeAgo } from "@/lib/admin/format";
import { getMonthlyScans, getOverviewTotals, getRecentActivity, type ActivityKind } from "@/lib/admin/overview";
import { site } from "@/lib/site";
import { requireUser } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Overview", robots: { index: false, follow: false } };

function greeting(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(now));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

const card = "rounded-2xl border border-line bg-white";
const heading = "text-base font-semibold tracking-normal text-ink";

function Stat({ label, value, icon, href, note, warn }: { label: string; value: string; icon: React.ReactNode; href?: string; note?: string; warn?: boolean }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        <span className="grid size-9 place-items-center rounded-lg bg-retail-soft text-retail-dark">{icon}</span>
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      {note ? <p className={`mt-1 text-[13px] ${warn ? "text-danger" : "text-muted"}`}>{note}</p> : null}
    </>
  );
  return href ? (
    <Link href={href} className={`${card} block p-5 hover:bg-pill`}>
      {body}
    </Link>
  ) : (
    <div className={`${card} p-5`}>{body}</div>
  );
}

const ACTIVITY_ICON: Record<ActivityKind, React.ReactNode> = {
  fraud: <FraudIcon className="size-[18px]" />,
  application: <CheckCircleIcon className="size-[18px]" />,
  registration: <UserPlusIcon className="size-[18px]" />,
};

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const now = new Date();
  const thisYear = Number(new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: "Africa/Lagos" }).format(now));
  const years = [thisYear, thisYear - 1, thisYear - 2];
  const requested = Math.floor(Number(sp.year));
  const year = years.includes(requested) ? requested : thisYear;

  const [fraud, apps, totals, priority, pending, activity, monthly] = await Promise.all([
    getFraudSummary(),
    getApplicationSummary(),
    getOverviewTotals(),
    getFraudCases({ tab: "open", search: "", severity: "", status: "", page: 1, pageSize: 5 }),
    getApplications({ tab: "pending", search: "", kind: "", reviewer: "", page: 1, pageSize: 4 }),
    getRecentActivity(8),
    getMonthlyScans(year),
  ]);

  // Only things that are really overdue. Unreconciled payments join this when Payments exists.
  const reasons: string[] = [];
  if (fraud.overdue > 0) reasons.push(`${fraud.overdue} fraud ${fraud.overdue === 1 ? "case is" : "cases are"} overdue`);
  if (apps.overdue > 0) reasons.push(`${apps.overdue} ${apps.overdue === 1 ? "application is" : "applications are"} past the ${TARGET_DAYS}-day review target`);

  return (
    <>
      <AdminTopBar title="Overview" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {greeting(now)}
            {user.firstName ? `, ${user.firstName}` : ""}
          </h1>
          <p className="mt-1 text-[15px] text-body">Here&apos;s what&apos;s happening across the SKANPROOV ecosystem today.</p>
          <p className="mt-0.5 text-sm text-muted">{formatLongDate(now)}</p>
        </div>

        {reasons.length > 0 ? (
          <section role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-danger/30 bg-danger-soft p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 text-danger">
                <AlertIcon className="size-6" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-danger">Needs attention now</h2>
                <p className="mt-0.5 text-sm text-ink">{reasons.join(" · ")}</p>
              </div>
            </div>
            <Link href={fraud.overdue > 0 ? site.admin.fraud : site.admin.applications} className="inline-flex h-10 items-center rounded-xl bg-danger px-5 text-sm font-medium text-white hover:opacity-90">
              {fraud.overdue > 0 ? "Review Fraud Cases →" : "Review Applications →"}
            </Link>
          </section>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Stat label="Manufacturers" value={compactNumber(totals.manufacturers)} icon={<BuildingIcon />} />
          <Stat label="Retailers" value={compactNumber(totals.retailers)} icon={<StoreIcon />} />
          <Stat label="Open Fraud Cases" value={compactNumber(fraud.open)} icon={<FraudIcon />} href={site.admin.fraud} note={`${fraud.criticalUnassigned} critical unassigned`} warn={fraud.criticalUnassigned > 0} />
          <Stat label="Verified Scans" value={compactNumber(totals.verifiedScans)} icon={<ScanIcon />} note="Genuine and safe" />
          <Stat label="Pending Applications" value={compactNumber(apps.pending)} icon={<ApplicationsIcon />} href={site.admin.applications} note={`${apps.awaiting} awaiting information`} />
        </div>

        <ScanChart year={year} years={years} data={monthly} />

        <section className={card}>
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className={heading}>Priority Fraud Cases</h2>
            <Link href={site.admin.fraud} className="text-sm font-medium text-retail-dark hover:underline">
              View all
            </Link>
          </div>
          {priority.rows.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">No open fraud cases.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">Case</th>
                    <th className="px-3 py-3 font-medium">Product / Batch No.</th>
                    <th className="px-3 py-3 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Scans</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">
                      <span className="sr-only">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {priority.rows.map((c) => (
                    <tr key={c.id} className="border-b border-row-line last:border-0">
                      <td className="px-5 py-3.5 font-medium text-ink">{caseCode(c.caseNo)}</td>
                      <td className="px-3 py-3.5">
                        <p className="font-medium text-ink">{c.productName}</p>
                        <p className="text-[13px] text-muted">Batch {c.batchNumber}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-body">{formatDate(c.openedAt)}</td>
                      <td className="px-3 py-3.5 text-body">{c.scanCount.toLocaleString("en-NG")}</td>
                      <td className="px-3 py-3.5">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`${site.admin.fraud}/${c.id}`}
                          className={`inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium ${c.status === "open" || c.status === "under_investigation" ? "bg-retail text-white hover:bg-retail-dark" : "border border-retail text-retail hover:bg-retail-soft"}`}
                        >
                          {c.status === "open" || c.status === "under_investigation" ? "Investigate" : "View Case"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className={`${card} p-5`}>
            <h2 className={heading}>Recent Activity</h2>
            {activity.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nothing yet. New applications and staff actions on fraud cases and applications appear here.</p>
            ) : (
              <ul className="mt-4 grid gap-x-8 gap-y-1 sm:grid-cols-2">
                {activity.map((a, i) => (
                  <li key={`${a.at}-${i}`}>
                    <Link href={a.link} className="flex items-start gap-3 rounded-xl py-2.5 hover:bg-pill sm:px-2">
                      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-retail-soft text-retail-dark">{ACTIVITY_ICON[a.kind] ?? <NoteIcon className="size-[18px]" />}</span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-ink">{a.title}</span>
                        <span className="block truncate text-[13px] text-body">{a.detail}</span>
                        <span className="block text-xs text-muted">{timeAgo(a.at)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card}>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className={heading}>Pending Actions</h2>
              <Link href={site.admin.applications} className="text-sm font-medium text-retail-dark hover:underline">
                View all
              </Link>
            </div>
            {pending.rows.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted">No applications are waiting for review.</p>
            ) : (
              <>
                <ul className="divide-y divide-row-line">
                  {pending.rows.map((a) => {
                    const days = daysWaiting(a.submittedAt);
                    const overdue = days >= TARGET_DAYS;
                    const dueToday = !overdue && days === TARGET_DAYS - 1;
                    return (
                      <li key={`${a.kind}-${a.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2">
                            {overdue ? <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">Overdue</span> : null}
                            {dueToday ? <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-medium text-warn">Due today</span> : null}
                            <span className="truncate text-sm font-medium text-ink">
                              {KIND_LABEL[a.kind]} application · {a.name}
                            </span>
                          </p>
                          <p className="mt-0.5 truncate text-[13px] text-muted">
                            {applicationCode(a.appNo)} · waiting {days === 0 ? "since today" : `${days} ${days === 1 ? "day" : "days"}`}
                          </p>
                        </div>
                        <Link href={`${site.admin.applications}/${a.kind}/${a.id}`} className="inline-flex h-9 shrink-0 items-center rounded-lg bg-retail px-4 text-sm font-medium text-white hover:bg-retail-dark">
                          Review
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <p className="border-t border-line px-5 py-3 text-xs text-muted">
                  Sorted by urgency · {pending.rows.length} shown of {pending.total}
                </p>
              </>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
