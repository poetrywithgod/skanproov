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
