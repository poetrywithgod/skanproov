import Link from "next/link";
import { site } from "@/lib/site";

export type ReviewSummary = {
  business: string;
  storeType: string | null;
  rcNumber: string | null;
  address: string;
  /** City or LGA (and state, when known). */
  place: string;
  status: "pending" | "awaiting_information" | "approved" | "rejected";
};

const COPY = {
  pending: {
    title: "Your application is with SKANPROOV",
    body: "We review every business before it can receive cartons. We will email you when it is approved, or if we need more information. You can look around the app while you wait.",
  },
  awaiting_information: {
    title: "We need a little more information",
    body: "Your application is paused until you answer SKANPROOV's request. Open Settings in the app to read it and reply.",
  },
  approved: {
    title: "Your business is approved",
    body: "You can now scan cartons and connect with manufacturers.",
  },
  rejected: {
    title: "We need more information",
    body: "Your application was not approved yet. SKANPROOV will be in touch with what is needed.",
  },
} as const;

/**
 * Step 4. DEFERRED(D26) DESIGN PENDING: Amaka has not sent the Review screen yet, so this is a plain
 * confirmation with a summary. Replace it when the design arrives.
 */
export function ReviewStep({ summary }: { summary: ReviewSummary }) {
  const copy = COPY[summary.status];
  const rows: [string, string][] = [
    ["Business", summary.business],
    ["Business type", summary.storeType ?? "—"],
    ["RC number", summary.rcNumber || "—"],
    ["Address", `${summary.address}, ${summary.place}`],
  ];

  return (
    <div>
      <h1 className="text-[22px] font-medium tracking-normal text-ink">{copy.title}</h1>
      <p className="mt-1.5 text-base leading-snug text-body">{copy.body}</p>

      <div
        className="mt-8 flex items-center gap-3 rounded-2xl bg-brand-soft px-5 py-4"
        role="status"
      >
        <span
          className={`size-3 shrink-0 rounded-full ${summary.status === "pending" || summary.status === "awaiting_information" ? "bg-warn" : summary.status === "approved" ? "bg-brand" : "bg-danger"}`}
          aria-hidden="true"
        />
        <span className="text-base font-medium text-ink">
          Status:{" "}
          {summary.status === "pending"
            ? "Pending review"
            : summary.status === "awaiting_information"
              ? "Awaiting your answer"
              : summary.status === "approved"
              ? "Approved"
              : "More information needed"}
        </span>
      </div>

      <dl className="mt-6 divide-y divide-row-line rounded-2xl border border-line">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5 px-5 py-3.5 sm:flex-row sm:gap-6">
            <dt className="w-36 shrink-0 text-sm text-muted">{label}</dt>
            <dd className="min-w-0 break-words text-[15px] text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <Link
        href={site.retailer.home}
        className="mx-auto mt-9 flex h-[54px] w-full items-center justify-center rounded-xl bg-brand px-6 text-[15px] font-semibold text-white shadow-[0_6px_14px_-4px_rgba(10,122,74,0.45)] transition hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:w-[78%]"
      >
        {summary.status === "approved" ? "Open the app" : "Look around the app"}
      </Link>
    </div>
  );
}
