/** Staff notifications: the topics match the choices in Settings, grouped into five lists for reading. */
export type NotificationTopic =
  | "fraud_alerts"
  | "new_applications"
  | "application_updates"
  | "payment_alerts"
  | "manufacturer_responses"
  | "permission_requests"
  | "security_alerts";

export type NotificationCategory = "fraud" | "applications" | "payments" | "permissions" | "security";

export const NOTIFICATION_CATEGORIES: { key: NotificationCategory; label: string; topics: NotificationTopic[] }[] = [
  { key: "fraud", label: "Fraud", topics: ["fraud_alerts", "manufacturer_responses"] },
  { key: "applications", label: "Applications", topics: ["new_applications", "application_updates"] },
  { key: "payments", label: "Payments", topics: ["payment_alerts"] },
  { key: "permissions", label: "Permissions", topics: ["permission_requests"] },
  { key: "security", label: "Security", topics: ["security_alerts"] },
];

export function categoryOf(topic: NotificationTopic): NotificationCategory {
  return NOTIFICATION_CATEGORIES.find((c) => c.topics.includes(topic))?.key ?? "security";
}

export function categoryLabel(category: NotificationCategory): string {
  return NOTIFICATION_CATEGORIES.find((c) => c.key === category)?.label ?? "";
}

export type StaffNotification = {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  refLabel: string | null;
  link: string | null;
  linkLabel: string | null;
  createdAt: string;
  read: boolean;
};
