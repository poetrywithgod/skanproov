import { APP_STATUS_LABEL, KIND_LABEL, type ApplicationKind, type ApplicationStatus } from "@/lib/admin/applications-shared";

const STATUS_STYLE: Record<ApplicationStatus, string> = {
  pending: "bg-warn-soft text-warn",
  awaiting_information: "bg-blue-50 text-blue-800",
  approved: "bg-retail-soft text-retail-dark",
  rejected: "bg-danger-soft text-danger",
};

export function AppStatusBadge({ status }: { status: ApplicationStatus }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[status]}`}>{APP_STATUS_LABEL[status]}</span>;
}

export function KindBadge({ kind }: { kind: ApplicationKind }) {
  return <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">{KIND_LABEL[kind]}</span>;
}
