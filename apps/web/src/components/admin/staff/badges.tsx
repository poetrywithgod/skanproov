import { ROLE_LABEL, type StaffRole } from "@/lib/admin/access";
import type { StaffStatus } from "@/lib/admin/staff-shared";

const STATUS: Record<StaffStatus, { label: string; cls: string }> = {
  active: { label: "Active", cls: "bg-retail-soft text-retail-dark" },
  pending_invitation: { label: "Pending invitation", cls: "bg-[#fdf1cf] text-[#8a5a00]" },
  suspended: { label: "Suspended", cls: "bg-danger-soft text-danger" },
};

export function StaffStatusBadge({ status }: { status: StaffStatus }) {
  const s = STATUS[status];
  return <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-medium ${s.cls}`}>{s.label}</span>;
}

export function MfaBadge({ on, label }: { on: boolean; label?: string }) {
  return <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-medium ${on ? "bg-retail-soft text-retail-dark" : "bg-[#fdf1cf] text-[#8a5a00]"}`}>{label ?? (on ? "Enabled" : "Not set up")}</span>;
}

export function RoleBadge({ role }: { role: StaffRole }) {
  return <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-medium ${role === "super_admin" ? "bg-[#e6ecfb] text-[#1e3a9a]" : "bg-pill text-body"}`}>{ROLE_LABEL[role]}</span>;
}

export function Avatar({ initials, size = "md" }: { initials: string; size?: "md" | "lg" }) {
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-retail-soft font-semibold text-retail-dark ${size === "lg" ? "size-12 text-base" : "size-10 text-[13px]"}`}>
      {initials}
    </span>
  );
}
