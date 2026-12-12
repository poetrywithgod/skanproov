import Link from "next/link";
import { setStaffNotificationReadAction } from "@/app/admin/(console)/notifications/actions";
import { categoryLabel, type NotificationCategory, type StaffNotification } from "@/lib/admin/notifications-shared";

const ICON_STYLE: Record<NotificationCategory, string> = {
  fraud: "bg-danger-soft text-danger",
  applications: "bg-[#eaf3fb] text-[#1d6fb8]",
  payments: "bg-retail-soft text-retail",
  permissions: "bg-[#f3f0fa] text-[#6a4bb5]",
  security: "bg-[#fdf3e3] text-[#b26a00]",
};

function CategoryIcon({ category }: { category: NotificationCategory }) {
  const common = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", className: "size-5", "aria-hidden": true } as const;
  if (category === "fraud") {
    return (
      <svg {...common}>
        <path d="M12 3 2.5 20h19L12 3Z" />
        <path d="M12 10v4M12 17.5v.01" />
      </svg>
    );
  }
  if (category === "applications") {
    return (
      <svg {...common}>
        <path d="M7 3h7l5 5v13H7V3Z" />
        <path d="M14 3v5h5M10 13h6M10 17h6" />
      </svg>
    );
  }
  if (category === "payments") {
    return (
      <svg {...common}>
        <rect x="3" y="6" width="18" height="12" rx="2" />
        <path d="M3 10h18M7 15h3" />
      </svg>
    );
  }
  if (category === "permissions") {
    return (
      <svg {...common}>
        <path d="M12 3 4 6v6c0 4.5 3.4 7.8 8 9 4.6-1.2 8-4.5 8-9V6l-8-3Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Lagos" });
}

/** One notification: what happened, when, the thing it is about, and what to do next. */
export function StaffNotificationItem({ item }: { item: StaffNotification }) {
  return (
    <li className={`relative flex gap-4 px-6 py-5 ${item.read ? "bg-white" : "bg-[#f3f8f5]"}`}>
      {item.read ? null : <span aria-label="Unread" className="absolute left-2.5 top-8 size-1.5 rounded-full bg-retail" />}
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${ICON_STYLE[item.category]}`}>
        <CategoryIcon category={item.category} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-[15px] font-semibold text-ink">{item.title}</h3>
          <time dateTime={item.createdAt} className="shrink-0 text-[13px] text-muted">
            {timeOf(item.createdAt)}
          </time>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-body">{item.body}</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[13px] text-muted">
            {categoryLabel(item.category)}
            {item.refLabel ? <span className="rounded-md border border-line bg-white px-2 py-0.5 font-mono text-xs text-body">{item.refLabel}</span> : null}
          </p>
          <div className="flex items-center gap-4">
            <form action={setStaffNotificationReadAction}>
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="read" value={item.read ? "false" : "true"} />
              <button type="submit" className="text-[13px] text-muted hover:text-ink hover:underline">
                {item.read ? "Mark as unread" : "Mark as read"}
              </button>
            </form>
            {item.link ? (
              <Link href={item.link} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3.5 text-sm font-medium text-ink transition hover:bg-surface-soft">
                {item.linkLabel ?? "Open"}
                <span aria-hidden="true">→</span>
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}
