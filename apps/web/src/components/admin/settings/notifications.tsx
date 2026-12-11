"use client";

import { useState, useTransition } from "react";
import { setNotificationPrefAction } from "@/app/admin/actions";
import { NOTIFICATION_TOPICS, type NotificationTopic } from "@/lib/admin/staff-shared";

/** Your own notification choices. They are saved now and used once Notifications is built (D29). */
export function NotificationToggles({ initial }: { initial: Partial<Record<NotificationTopic, boolean>> }) {
  const [prefs, setPrefs] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  const toggle = (topic: NotificationTopic) => {
    const next = !(prefs[topic] ?? true);
    setPrefs((p) => ({ ...p, [topic]: next }));
    setError(null);
    start(async () => {
      const r = await setNotificationPrefAction({ topic, enabled: next });
      if (!r.ok) {
        setPrefs((p) => ({ ...p, [topic]: !next }));
        setError(r.message);
      }
    });
  };

  return (
    <>
      <ul>
        {NOTIFICATION_TOPICS.map((t) => {
          const on = prefs[t.id] ?? true;
          return (
            <li key={t.id} className="flex items-center justify-between gap-4 border-b border-row-line px-5 py-4 last:border-0">
              <span className="text-[15px] font-medium text-ink" id={`n-${t.id}`}>
                {t.label}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-labelledby={`n-${t.id}`}
                onClick={() => toggle(t.id)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-retail ${on ? "bg-retail" : "bg-line-strong"}`}
              >
                <span aria-hidden="true" className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p role="alert" className="border-t border-line px-5 py-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </>
  );
}
