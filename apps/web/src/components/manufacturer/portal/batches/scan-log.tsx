import type { BatchScan } from "@/lib/manufacturer/scans";

const RESULT_LABEL: Record<string, string> = {
  genuine: "First scan",
  duplicate: "Scanned again",
  recalled: "Recalled",
  expired: "Expired",
};

const WHEN = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });

/** When and where the batch's codes were scanned. */
export function ScanLog({ scans }: { scans: BatchScan[] }) {
  return (
    <section className="mt-6 rounded-xl border border-line bg-white" aria-label="Scans">
      <h2 className="px-6 pt-6 text-lg font-semibold text-ink">Scans</h2>
      {scans.length === 0 ? (
        <p className="px-6 pt-2 pb-6 text-sm text-body">No code in this batch has been scanned yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-[15px]">
            <thead>
              <tr className="bg-[#f7f8f7] text-xs font-semibold text-body">
                <th scope="col" className="px-6 py-3.5">Date and time</th>
                <th scope="col" className="px-3 py-3.5">Result</th>
                <th scope="col" className="px-6 py-3.5">Location</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-row-line">
              {scans.map((scan) => (
                <tr key={scan.id}>
                  <td className="px-6 py-3.5 text-body">{WHEN.format(new Date(scan.scannedAt))}</td>
                  <td className={`px-3 py-3.5 font-medium ${scan.result === "genuine" ? "text-ink" : "text-danger"}`}>
                    {RESULT_LABEL[scan.result] ?? scan.result}
                  </td>
                  <td className="px-6 py-3.5">
                    {scan.lat !== null && scan.lng !== null ? (
                      <a
                        href={`https://www.google.com/maps?q=${scan.lat},${scan.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-retail hover:underline"
                      >
                        {scan.lat.toFixed(3)}, {scan.lng.toFixed(3)}
                      </a>
                    ) : (
                      <span className="text-muted">Not shared</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
