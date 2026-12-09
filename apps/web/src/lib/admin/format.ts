const DAY = 24 * 60 * 60 * 1000;

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }).format(new Date(iso));
}

/** "Due in 2 days", "Overdue by 5 hours" or "No deadline". */
export function dueLabel(dueAt: string | null, now = Date.now()): string {
  if (!dueAt) return "No deadline";
  const diff = new Date(dueAt).getTime() - now;
  const abs = Math.abs(diff);
  const text = abs >= DAY ? `${Math.round(abs / DAY)} ${Math.round(abs / DAY) === 1 ? "day" : "days"}` : `${Math.max(1, Math.round(abs / 3_600_000))} ${Math.round(abs / 3_600_000) <= 1 ? "hour" : "hours"}`;
  return diff < 0 ? `Overdue by ${text}` : `Due in ${text}`;
}

/** "Tuesday, October 21, 2026" */
export function formatLongDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "Africa/Lagos" }).format(date);
}

/** "5 minutes ago", "3 hours ago", "2 days ago", then the date. */
export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return formatDate(iso);
}

/** 1,240 stays 1,240; 12,400 becomes 12.4K; 2,300,000 becomes 2.3M. */
export function compactNumber(value: number): string {
  return value < 10_000 ? value.toLocaleString("en-NG") : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

/** "27 Oct, 11:05" */
export function formatNoteDate(iso: string): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(d);
  return `${day}, ${time}`;
}

/** Day and month, "27 Oct" */
export function formatDayMonth(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }).format(new Date(iso));
}

/** Time of day, "09:41" */
export function formatClock(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(new Date(iso));
}
