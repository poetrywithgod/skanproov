import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { categoryOf, type NotificationTopic, type StaffNotification } from "./notifications-shared";

export * from "./notifications-shared";

/** The signed-in staff member's latest notifications (up to 200), newest first. */
export const getStaffNotifications = cache(async (): Promise<StaffNotification[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_notifications");
  if (error) console.error("Could not load the staff notifications", error.message);
  return (
    (data ?? []) as {
      id: string;
      topic: string;
      title: string;
      body: string;
      ref_label: string | null;
      link: string | null;
      link_label: string | null;
      created_at: string;
      read_at: string | null;
    }[]
  ).map((row) => ({
    id: row.id,
    category: categoryOf(row.topic as NotificationTopic),
    title: row.title,
    body: row.body,
    refLabel: row.ref_label,
    link: row.link,
    linkLabel: row.link_label,
    createdAt: row.created_at,
    read: row.read_at !== null,
  }));
});

/** How many are unread, for the bell. It also adds the overdue alerts that no event announces. */
export const getUnreadCount = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_notification_summary");
  if (error) {
    console.error("Could not count the staff notifications", error.message);
    return 0;
  }
  return Number(data ?? 0);
});
