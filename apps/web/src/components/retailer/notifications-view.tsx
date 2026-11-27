"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { markNotificationsReadAction } from "@/app/retailer/actions";
import { AlertTriangleIcon, CalendarIcon, ChevronRightIcon, InfoIcon, ShieldXIcon } from "@/components/app/app-icons";
import { CheckIcon } from "@/components/icons";
import { formatScanTime } from "@/lib/retailer/format";
import type { Notification, NotificationKind } from "@/lib/retailer/notifications";

const TONE: Record<NotificationKind, string> = {
  suspicious: "bg-[#f6e7d2] text-[#8a4b05]",
  recalled: "bg-[#ecdcfb] text-[#6b2bb5]",
  expired: "bg-[#dfe5f2] text-[#3d4a63]",
  good: "bg-retail-soft text-retail-dark",
  warn: "bg-[#f6e7d2] text-[#8a4b05]",
  info: "bg-pill text-[#5b6660]",
};

/** The colour of the "Do not shelve" tag, matching each kind's icon. */
const TAG_TONE: Partial<Record<NotificationKind, string>> = {
  suspicious: "text-[#8a4b05]",
  recalled: "text-[#6b2bb5]",
  expired: "text-[#3d4a63]",
};

const ICON: Record<NotificationKind, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  suspicious: AlertTriangleIcon,
  recalled: ShieldXIcon,
  expired: CalendarIcon,
  good: CheckIcon,
  warn: AlertTriangleIcon,
  info: InfoIcon,
};

function KindIcon({ kind }: { kind: NotificationKind }) {
  const Icon = ICON[kind];
  return (
    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${TONE[kind]}`}>
      <Icon className="size-5" />
    </span>
  );
}

function MarkAllRead({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="text-sm font-semibold text-retail hover:text-retail-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-retail disabled:text-[#8f9496]"
    >
      {pending ? "Marking…" : "Mark all read"}
    </button>
  );
}

function Item({ n, now }: { n: Notification; now: Date }) {
  const tag = TAG_TONE[n.kind];
  const body = (
    <>
      <KindIcon kind={n.kind} />
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-3">
          <span className={`text-[15px] leading-snug ${n.unread ? "font-bold text-ink" : "font-semibold text-[#6b7570]"}`}>{n.title}</span>
          <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs text-muted">
            {formatScanTime(n.at, now)}
            {n.unread ? <span role="img" aria-label="Unread" className="size-2 rounded-full bg-retail" /> : null}
          </span>
        </span>
        {tag ? <span className={`mt-0.5 block text-xs font-bold ${tag}`}>Do not shelve</span> : null}
        <span className={`mt-1 block break-words text-[13px] leading-[1.45] ${n.unread ? "text-body" : "text-[#8a9490]"}`}>{n.body}</span>
      </span>
      {n.href ? <ChevronRightIcon className="mt-2 size-5 shrink-0 text-[#8f9496]" /> : null}
    </>
  );
  const cls = "flex items-start gap-3 p-3.5";
  return n.href ? (
    <Link href={n.href} className={`${cls} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-retail`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Group({ items, now, tone }: { items: Notification[]; now: Date; tone: "attention" | "updates" }) {
  return (
    <ul className={`divide-y divide-row-line overflow-hidden rounded-2xl border bg-white ${tone === "attention" ? "border-danger/40" : "border-line"}`}>
      {items.map((n) => (
        <li key={n.id}>
          <Item n={n} now={now} />
        </li>
      ))}
    </ul>
  );
}

/** All or Unread, with Needs attention first and Updates below, and Mark all read. */
export function NotificationsView({
  attention,
  updates,
  unread,
  now,
}: {
  attention: Notification[];
  updates: Notification[];
  unread: number;
  now: string;
}) {
  const [tab, setTab] = useState<"all" | "unread">("all");
  const nowDate = new Date(now);
  const showAttention = tab === "all" ? attention : attention.filter((n) => n.unread);
  const showUpdates = tab === "all" ? updates : updates.filter((n) => n.unread);
  const tabs = [
    { key: "all" as const, label: "All" },
    { key: "unread" as const, label: `Unread (${unread})` },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-normal text-ink">Notifications</h1>
        <form action={markNotificationsReadAction}>
          <MarkAllRead disabled={unread === 0} />
        </form>
      </div>

      <div role="tablist" aria-label="Notifications" className="flex rounded-2xl bg-track p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            aria-controls="notifications-panel"
            onClick={() => setTab(t.key)}
            className={`h-10 flex-1 rounded-xl text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-retail ${
              tab === t.key ? "bg-white text-ink shadow-[0_1px_3px_rgba(15,31,23,0.1)]" : "text-[#5b6660]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="notifications-panel" role="tabpanel" className="space-y-5">
        {showAttention.length === 0 && showUpdates.length === 0 ? (
          <div className="rounded-2xl border border-line bg-white px-5 py-8 text-center">
            <p className="text-[15px] font-semibold text-ink">{tab === "unread" ? "You're all caught up" : "Nothing here yet"}</p>
            <p className="mx-auto mt-1 max-w-[280px] text-[13px] leading-[1.5] text-body">
              {tab === "unread"
                ? "New alerts and updates will show here."
                : "Suspicious, recalled and expired cartons, and approvals on your shop, will show here."}
            </p>
          </div>
        ) : null}

        {showAttention.length > 0 ? (
          <section aria-labelledby="needs-attention">
            <h2 id="needs-attention" className="mb-2 px-1 text-sm font-bold tracking-normal text-danger">
              Needs attention ({showAttention.length})
            </h2>
            <Group items={showAttention} now={nowDate} tone="attention" />
          </section>
        ) : null}

        {showUpdates.length > 0 ? (
          <section aria-labelledby="updates">
            <h2 id="updates" className="mb-2 px-1 text-sm font-bold tracking-normal text-body">
              Updates
            </h2>
            <Group items={showUpdates} now={nowDate} tone="updates" />
          </section>
        ) : null}
      </div>
    </div>
  );
}
