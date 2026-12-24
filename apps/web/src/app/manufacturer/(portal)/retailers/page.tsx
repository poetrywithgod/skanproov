import type { Metadata } from "next";
import { DirectoryPager, DirectorySearch } from "@/components/directory";
import { PortalTopBar } from "@/components/manufacturer/portal/portal-top-bar";
import { PageHeading, formatDate } from "@/components/manufacturer/portal/products/bits";
import { DIRECTORY_PAGE_SIZE, directoryQuery, getMyRetailers } from "@/lib/directory";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Retailers", robots: { index: false } };

export default async function RetailersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { search, page } = directoryQuery(await searchParams);
  const { rows, total, failed } = await getMyRetailers(search, page);

  return (
    <>
      <PortalTopBar title="Retailers" />
      <main className="px-5 py-6 sm:px-8">
        <PageHeading title="Retailers" subtitle="Approved shops that have connected to your company." />
        <section className="mt-6 rounded-xl border border-line bg-white" aria-label="Connected retailers">
          <div className="border-b border-row-line p-4 sm:p-5">
            <DirectorySearch action={site.manufacturer.retailers} query={search} label="Search shop, city or state" />
          </div>
          {rows.length === 0 ? (
            <p role="status" className="px-5 py-14 text-center text-sm text-muted">
              {failed
                ? "The list couldn't be loaded. Please refresh the page."
                : search || page > 1
                  ? "No retailers match."
                  : "No retailers yet. A shop appears here once it is approved and connects to your company in its SKANPROOV app."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-row-line text-[13px] text-muted">
                    <th className="px-5 py-3 font-medium">Shop</th>
                    <th className="px-3 py-3 font-medium">Contact</th>
                    <th className="px-3 py-3 font-medium">Branches</th>
                    <th className="px-3 py-3 font-medium">Cartons received</th>
                    <th className="px-5 py-3 font-medium">Connected</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-row-line align-top last:border-0">
                      <td className="px-5 py-4">
                        <p className="font-medium text-ink">{row.name}</p>
                        <p className="text-[13px] text-muted">{row.store_type}</p>
                      </td>
                      <td className="px-3 py-4 text-body">
                        <p>{row.contact_name ?? "—"}</p>
                        {row.phone ? (
                          <a href={`tel:${row.phone}`} className="block text-[13px] text-retail hover:underline">
                            {row.phone}
                          </a>
                        ) : null}
                        {row.email ? (
                          <a href={`mailto:${row.email}`} className="block text-[13px] text-retail hover:underline">
                            {row.email}
                          </a>
                        ) : null}
                      </td>
                      <td className="px-3 py-4 text-body">
                        <ul className="space-y-1.5">
                          {row.branches.map((b) => (
                            <li key={b.name}>
                              <p className="text-ink">{b.name}</p>
                              <p className="text-[13px] text-muted">{[b.address, b.city, b.state].filter(Boolean).join(", ")}</p>
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="px-3 py-4 text-body">{row.cartons_received}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-body">{formatDate(row.connected_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <DirectoryPager base={site.manufacturer.retailers} query={search} page={page} shown={rows.length} total={total} pageSize={DIRECTORY_PAGE_SIZE} />
        </section>
      </main>
    </>
  );
}
