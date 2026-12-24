import Link from "next/link";
import { compactNumber } from "@/lib/admin/format";
import type { MonthlyScans } from "@/lib/admin/overview";
import { site } from "@/lib/site";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Scans per month for one year, stacked by what the scan found. Real totals from customer and retailer carton scans. */
export function ScanChart({ year, years, data }: { year: number; years: number[]; data: MonthlyScans[] | null }) {
  const totals = (data ?? []).map((m) => m.authentic + m.flagged + m.other);
  const sum = totals.reduce((a, b) => a + b, 0);
  const authentic = (data ?? []).reduce((a, m) => a + m.authentic, 0);
  const flagged = (data ?? []).reduce((a, m) => a + m.flagged, 0);
  const top = Math.max(1, ...totals);
  const ticks = [top, (top * 2) / 3, top / 3, 0].map((v) => Math.round(v));
  const height = 176;

  return (
    <section className="rounded-2xl border border-line bg-white p-5 sm:p-6" aria-labelledby="scan-activity">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="scan-activity" className="text-base font-semibold tracking-normal text-ink">
          Scan Activity
        </h2>
        <nav aria-label="Year" className="flex gap-1">
          {years.map((y) => (
            <Link
              key={y}
              href={y === years[0] ? site.admin.home : `${site.admin.home}?year=${y}`}
              aria-current={y === year ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${y === year ? "bg-retail-soft text-retail-dark" : "text-body hover:bg-pill"}`}
            >
              {y}
            </Link>
          ))}
        </nav>
      </div>

      {!data ? (
        <p role="status" className="mt-5 rounded-xl bg-pill px-4 py-10 text-center text-sm text-body">
          Scan activity couldn&apos;t be loaded. Please refresh the page.
        </p>
      ) : sum === 0 ? (
        <p role="status" className="mt-5 rounded-xl border border-dashed border-line-strong px-6 py-12 text-center text-sm text-body">
          No scans in {year}. Scans appear here once customers verify codes and retailers scan cartons.
        </p>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-3">
            <div>
              <p className="text-[32px] font-semibold leading-none tracking-tight text-ink">{sum.toLocaleString("en-NG")}</p>
              <p className="mt-1.5 text-xs text-muted">Total scans in {year}</p>
            </div>
            <div className="border-l border-line pl-8">
              <p className="text-[32px] font-semibold leading-none tracking-tight text-retail-dark">{((authentic / sum) * 100).toFixed(1)}%</p>
              <p className="mt-1.5 text-xs text-muted">Authentic results</p>
            </div>
            <div className="border-l border-line pl-8">
              <p className="text-[32px] font-semibold leading-none tracking-tight text-danger">{flagged.toLocaleString("en-NG")}</p>
              <p className="mt-1.5 text-xs text-muted">Duplicate or suspicious</p>
            </div>
          </div>

          <div className="mt-6 flex gap-3" role="img" aria-label={`Scans per month in ${year}: ${data.map((m, i) => `${MONTHS[i]} ${totals[i]}`).join(", ")}`}>
            <div className="flex flex-col justify-between pb-6 text-right text-[11px] text-muted" style={{ height }} aria-hidden="true">
              {ticks.map((t, i) => (
                <span key={i}>{compactNumber(t)}</span>
              ))}
            </div>
            <div className="grid flex-1 grid-cols-12 items-end gap-1.5 border-b border-line sm:gap-2.5" style={{ height }} aria-hidden="true">
              {data.map((m, i) => {
                const px = (n: number) => (n > 0 ? Math.max(2, (n / top) * (height - 28)) : 0);
                return (
                  <div key={m.month} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <div className="flex w-full max-w-[36px] flex-col justify-end overflow-hidden rounded-t-md" title={`${MONTHS[i]}: ${totals[i]} scans`}>
                      <div className="bg-danger" style={{ height: px(m.flagged) }} />
                      <div className="bg-line-strong" style={{ height: px(m.other) }} />
                      <div className="bg-retail" style={{ height: px(m.authentic) }} />
                    </div>
                    <span className="text-[11px] text-muted">{MONTHS[i]}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* The wrapper hides the table: a caption ignores sr-only on the table itself and showed over the legend. */}
          <div className="sr-only">
          <table>
            <caption>Scans per month, {year}</caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Authentic</th>
                <th scope="col">Duplicate or suspicious</th>
                <th scope="col">Other</th>
              </tr>
            </thead>
            <tbody>
              {data.map((m, i) => (
                <tr key={m.month}>
                  <th scope="row">{MONTHS[i]}</th>
                  <td>{m.authentic}</td>
                  <td>{m.flagged}</td>
                  <td>{m.other}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>

          <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-body">
            <span>
              <span aria-hidden="true" className="mr-1.5 inline-block size-2 rounded-full bg-retail" />
              Authentic
            </span>
            <span>
              <span aria-hidden="true" className="mr-1.5 inline-block size-2 rounded-full bg-danger" />
              Duplicate or suspicious
            </span>
            <span>
              <span aria-hidden="true" className="mr-1.5 inline-block size-2 rounded-full bg-line-strong" />
              Recalled or expired
            </span>
          </p>
        </>
      )}
      {/* DEFERRED(D02): scan locations. The design's city breakdown and "Top Scan Location" wait for a place lookup. */}
      <p className="mt-4 border-t border-row-line pt-3 text-xs text-muted">Scans by city are not connected yet (D02).</p>
    </section>
  );
}
