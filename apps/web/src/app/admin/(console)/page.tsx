import type { Metadata } from "next";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { requireUser } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Overview", robots: { index: false, follow: false } };

/** What the design's Overview holds and what each part waits for (docs/DEFERRED.md, D29). */
const WAITING: readonly { title: string; note: string }[] = [
  { title: "Needs attention", note: "Overdue fraud cases, applications past the 48-hour review window and unreconciled payments. Waits for Fraud, Applications and Payments." },
  { title: "Totals", note: "Total manufacturers, total retailers, open fraud cases, verified scans and pending applications. Waits for the screens that own each number." },
  { title: "Top scan location", note: "Scans by city per month. Waits for a place lookup for scan locations (D02)." },
  { title: "Priority fraud cases", note: "The most urgent open cases. Waits for Fraud." },
  { title: "Recent activity", note: "A log of the team's latest actions. Waits for staff actions to be recorded." },
  { title: "Pending actions", note: "Applications and reviews sorted by urgency. Waits for Applications." },
];

function greeting(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(now));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default async function AdminOverviewPage() {
  const user = await requireUser();
  const now = new Date();
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" }).format(now);

  return (
    <>
      <AdminTopBar title="Overview" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div>
          <p className="text-sm text-muted">{today}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
            {greeting(now)}
            {user.firstName ? `, ${user.firstName}` : ""}
          </h1>
          <p className="mt-1 text-[15px] text-body">Here&apos;s what&apos;s happening across the SKANPROOV ecosystem today.</p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {WAITING.map((item) => (
            <li key={item.title} className="rounded-2xl border border-dashed border-line-strong bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold tracking-normal text-ink">{item.title}</h2>
                <span className="shrink-0 rounded-full bg-pill px-2.5 py-1 text-xs font-medium text-muted">Not connected yet</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-body">{item.note}</p>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
