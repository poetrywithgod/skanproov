import type { Metadata } from "next";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { InfoIcon } from "@/components/admin/icons";
import { NotConnected, RulesCards } from "@/components/admin/settings/rules-form";
import { NotificationToggles } from "@/components/admin/settings/notifications";
import { ThresholdActions } from "@/components/admin/settings/thresholds";
import { getNotificationPrefs, getPlatformSettings } from "@/lib/admin/staff";

export const metadata: Metadata = { title: "Settings", robots: { index: false, follow: false } };

const SECTIONS = [
  ["fraud", "Fraud detection thresholds"],
  ["review", "Application review targets"],
  ["reminders", "Payment reminder rules"],
  ["grace", "Subscription grace period"],
  ["security", "Staff security"],
  ["notifications", "Notification preferences"],
] as const;

const card = "scroll-mt-6 rounded-2xl border border-line bg-white";
const head = "flex items-center justify-between gap-3 border-b border-line px-5 py-4";
const h2 = "text-base font-semibold tracking-normal text-ink";
const tag = <span className="rounded-md bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger">Super Admin only</span>;

function Value({ title, note, value }: { title: string; note: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-row-line px-5 py-4">
      <div>
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-[13px] text-muted">{note}</p>
      </div>
      <p className="shrink-0 text-[15px] font-semibold text-ink">{value}</p>
    </div>
  );
}

function Always({ title, note, notConnected }: { title: string; note: string; notConnected?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-row-line px-5 py-4 last:border-0">
      <div>
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-muted">{note}</p>
      </div>
      {notConnected ? (
        <NotConnected />
      ) : (
        <span className="flex shrink-0 items-center gap-2 text-sm text-muted">
          Always on
          <span aria-hidden="true" className="relative h-6 w-11 rounded-full bg-retail/60">
            <span className="absolute left-[22px] top-0.5 size-5 rounded-full bg-white shadow" />
          </span>
        </span>
      )}
    </div>
  );
}

export default async function SettingsPage() {
  const [s, prefs] = await Promise.all([getPlatformSettings(), getNotificationPrefs()]);

  return (
    <>
      <AdminTopBar title="Settings" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-ink">Settings</h1>
          <p className="mt-2 text-[15px] text-body">Platform-level configuration for authorised administrators</p>
        </div>

        <div role="note" className="flex items-start gap-3 rounded-xl border border-[#cfd9f3] bg-[#eaf0fb] px-4 py-3.5 text-sm text-[#1e3a9a]">
          <InfoIcon className="mt-0.5 size-5 shrink-0" />
          <p>
            <strong className="block text-[15px]">Access is role-based</strong>
            Only Super Admins can open Settings. Changes are recorded in the staff activity log.
          </p>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-[14rem_1fr]">
          <nav aria-label="Settings sections" className="hidden lg:sticky lg:top-6 lg:block">
            <ul className="space-y-1 text-[15px]">
              {SECTIONS.map(([id, label], i) => (
                <li key={id}>
                  <a href={`#${id}`} className={`block rounded-lg px-3 py-2 hover:bg-pill ${i === 0 ? "bg-retail-soft font-semibold text-retail-dark" : "text-body"}`}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-6">
            {/* DEFERRED(D43): the design's "Platform configuration" card (free-tier manufacturer connections) is left out: there are no free tiers or connection limits (retailers connect instantly). */}
            <section id="fraud" aria-labelledby="fraud-h" className={card}>
              <div className={head}>
                <h2 id="fraud-h" className={h2}>
                  Fraud detection thresholds
                </h2>
                {tag}
              </div>
              <Value title="Duplicate-scan alert" note="Scans of one carton code allowed within the window" value={`${s.duplicateScans} scans / ${s.duplicateHours}h`} />
              <Value title="Multi-location alert" note="Locations allowed for one carton code" value={`${s.locations} locations`} />
              <Value title="Expired-code scan alert" note="Scans of expired codes before an alert" value={`${s.expiredScans} scans`} />
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <p className="max-w-xs text-[13px] leading-snug text-muted">Values change only after a second admin approves a proposal.</p>
                <ThresholdActions settings={s} />
              </div>
              {s.pendingThresholds ? (
                <p className="border-t border-line px-5 py-3 text-sm text-[#1e3a9a]">
                  A proposal ({s.pendingThresholds.scans} scans / {s.pendingThresholds.hours}h · {s.pendingThresholds.locations} locations · {s.pendingThresholds.expired} expired scans) is waiting for another Super Admin.
                </p>
              ) : null}
              {/* DEFERRED(D31, D43): automatic detection is not built, so these numbers are stored but not used yet. */}
              <div className="border-t border-row-line px-5 py-3">
                <NotConnected /> <span className="ml-2 text-[13px] text-muted">Cases open from reports for now, so these numbers wait for automatic detection.</span>
              </div>
            </section>

            <RulesCards reviewDays={s.reviewDays} intervalDays={s.reminderIntervalDays} maxReminders={s.maxReminders} graceDays={s.graceDays} />

            <section id="security" aria-labelledby="security-h" className={card}>
              <div className={head}>
                <h2 id="security-h" className={h2}>
                  Staff security
                </h2>
                {tag}
              </div>
              {/* DEFERRED(D43): sign-in is not blocked for staff without MFA yet. */}
              <Always title="Require MFA before protected features" note="Staff must finish MFA setup first" notConnected />
              <Always title="Second Super Admin approval" note="Role and permission changes need a second Super Admin, never the requester" />
              <Always title="Protect the last Super Admin" note="The last active Super Admin cannot be removed or suspended" />
              <p className="border-t border-line px-5 py-3.5 text-[13px] text-muted">Required by the platform. These can&apos;t be turned off.</p>
            </section>

            <section id="notifications" aria-labelledby="notifications-h" className={card}>
              <div className={head}>
                <h2 id="notifications-h" className={h2}>
                  Notification preferences
                </h2>
                <span className="text-sm text-muted">Your own account</span>
              </div>
              <NotificationToggles initial={prefs} />
              {/* DEFERRED(D29): Notifications is not built, so these choices are saved but nothing is sent yet. */}
              <div className="border-t border-row-line px-5 py-3 text-[13px] text-muted">Your choices are saved now and used once Notifications is built.</div>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
