import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { DirectoryPager, DirectorySearch } from "@/components/directory";
import { canOpen } from "@/lib/admin/access";
import { formatDate } from "@/lib/admin/format";
import { getMyRole } from "@/lib/admin/staff";
import { DIRECTORY_PAGE_SIZE, directoryQuery, getAllRetailers, type RetailerRow } from "@/lib/directory";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Retailers", robots: { index: false, follow: false } };

const STATUS: Record<RetailerRow["status"], { label: string; tone: string }> = {
  approved: { label: "Approved", tone: "bg-retail-soft text-retail-dark" },
  pending: { label: "Pending review", tone: "bg-warn-soft text-warn" },
  awaiting_information: { label: "Awaiting information", tone: "bg-warn-soft text-warn" },
  rejected: { label: "Rejected", tone: "bg-danger-soft text-danger" },
};

export default async function RetailersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  if (!canOpen(await getMyRole(), "retailers")) redirect(site.admin.home);
  const { search, page } = directoryQuery(await searchParams);
  const { rows, total, failed } = await getAllRetailers(search, page);

  return (
    <>
      <AdminTopBar title="Retailers" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Retailers</h1>
          <p className="mt-1 text-[15px] text-body">Every shop registered on SKANPROOV.</p>
        </div>
        <section className="rounded-2xl border border-line bg-white">
          <div className="border-b border-line p-4 sm:p-5">
            <DirectorySearch action={site.admin.retailers} query={search} label="Search name, RC number, state or contact" />
          </div>
          {rows.length === 0 ? (
            <p role="status" className="px-5 py-14 text-center text-[15px] text-muted">
              {failed ? "The list couldn't be loaded. Please refresh the page." : search || page > 1 ? "No retailers match." : "No retailers yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">Shop</th>
                    <th className="px-3 py-3 font-medium">Contact</th>
                    <th className="px-3 py-3 font-medium">State</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Branches approved</th>
                    <th className="px-3 py-3 font-medium">Manufacturers</th>
                    <th className="px-5 py-3 font-medium">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-row-line align-top last:border-0">
                      <td className="px-5 py-4">
                        <p className="font-medium text-ink">{row.name}</p>
                        <p className="text-[13px] text-muted">{[row.store_type, row.rc_number].filter(Boolean).join(" · ")}</p>
                      </td>
                      <td className="px-3 py-4 text-body">
                        <p>{row.contact_name ?? "—"}</p>
                        <p className="text-[13px] text-muted">{[row.email, row.phone].filter(Boolean).join(" · ")}</p>
                      </td>
                      <td className="px-3 py-4 text-body">{row.state ?? "—"}</td>
                      <td className="px-3 py-4">
                        <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${STATUS[row.status].tone}`}>{STATUS[row.status].label}</span>
                      </td>
                      <td className="px-3 py-4 text-body">
                        {row.approved_branches} of {row.branches}
                      </td>
                      <td className="px-3 py-4 text-body">{row.manufacturers}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-body">{formatDate(row.joined_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <DirectoryPager base={site.admin.retailers} query={search} page={page} shown={rows.length} total={total} pageSize={DIRECTORY_PAGE_SIZE} />
        </section>
      </main>
    </>
  );
}
