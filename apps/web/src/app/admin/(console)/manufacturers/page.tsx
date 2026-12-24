import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { DirectoryPager, DirectorySearch } from "@/components/directory";
import { canOpen } from "@/lib/admin/access";
import { formatDate } from "@/lib/admin/format";
import { getMyRole } from "@/lib/admin/staff";
import { DIRECTORY_PAGE_SIZE, directoryQuery, getAllManufacturers } from "@/lib/directory";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Manufacturers", robots: { index: false, follow: false } };

export default async function ManufacturersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  if (!canOpen(await getMyRole(), "manufacturers")) redirect(site.admin.home);
  const { search, page } = directoryQuery(await searchParams);
  const { rows, total, failed } = await getAllManufacturers(search, page);

  return (
    <>
      <AdminTopBar title="Manufacturers" />
      <main className="space-y-6 px-5 py-6 sm:px-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Manufacturers</h1>
          <p className="mt-1 text-[15px] text-body">Every company registered on SKANPROOV.</p>
        </div>
        <section className="rounded-2xl border border-line bg-white">
          <div className="border-b border-line p-4 sm:p-5">
            <DirectorySearch action={site.admin.manufacturers} query={search} label="Search name, RC number, state or contact" />
          </div>
          {rows.length === 0 ? (
            <p role="status" className="px-5 py-14 text-center text-[15px] text-muted">
              {failed ? "The list couldn't be loaded. Please refresh the page." : search || page > 1 ? "No manufacturers match." : "No manufacturers yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">Company</th>
                    <th className="px-3 py-3 font-medium">Contact</th>
                    <th className="px-3 py-3 font-medium">State</th>
                    <th className="px-3 py-3 font-medium">Products</th>
                    <th className="px-3 py-3 font-medium">Batches</th>
                    <th className="px-3 py-3 font-medium">Retailers</th>
                    <th className="px-5 py-3 font-medium">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-row-line align-top last:border-0">
                      <td className="px-5 py-4">
                        <p className="font-medium text-ink">{row.name}</p>
                        <p className="text-[13px] text-muted">
                          {row.rc_number ?? "No RC number"} · {row.verified ? "Verified" : "Not verified"}
                        </p>
                      </td>
                      <td className="px-3 py-4 text-body">
                        <p>{row.contact_name ?? "—"}</p>
                        <p className="text-[13px] text-muted">{[row.email, row.phone].filter(Boolean).join(" · ")}</p>
                      </td>
                      <td className="px-3 py-4 text-body">{row.state ?? "—"}</td>
                      <td className="px-3 py-4 text-body">{row.products}</td>
                      <td className="px-3 py-4 text-body">{row.batches}</td>
                      <td className="px-3 py-4 text-body">{row.retailers}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-body">{formatDate(row.joined_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <DirectoryPager base={site.admin.manufacturers} query={search} page={page} shown={rows.length} total={total} pageSize={DIRECTORY_PAGE_SIZE} />
        </section>
      </main>
    </>
  );
}
