import type { ReactNode } from "react";

export { BellIcon, ChevronIcon, CloseIcon, MenuIcon, OverviewIcon, SettingsIcon } from "@/components/manufacturer/portal/icons";

function Icon({ children, className = "size-5" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {children}
    </svg>
  );
}

type P = { className?: string };

export const FraudIcon = (p: P) => (
  <Icon {...p}>
    <path d="M12 3 5 6v5.5c0 4.2 2.8 7.8 7 9.5 4.2-1.7 7-5.3 7-9.5V6l-7-3Z" />
    <path d="M12 8.5v4M12 15.6v.01" />
  </Icon>
);
export const ApplicationsIcon = (p: P) => (
  <Icon {...p}>
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <path d="M9 4V3h6v1M9 11h6M9 15h6" />
  </Icon>
);
export const PaymentsIcon = (p: P) => (
  <Icon {...p}>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <path d="M3 10h18M7 15h3" />
  </Icon>
);
export const StaffIcon = (p: P) => (
  <Icon {...p}>
    <circle cx="9" cy="8.5" r="3.2" />
    <path d="M3.5 19c.5-3 2.7-4.7 5.5-4.7s5 1.7 5.5 4.7" />
    <path d="M16 6.2a3 3 0 0 1 0 5.6M18 14.6c1.6.6 2.6 2 2.9 4.4" />
  </Icon>
);
