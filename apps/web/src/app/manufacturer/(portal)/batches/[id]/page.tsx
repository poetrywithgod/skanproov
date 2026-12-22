import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BatchesBreadcrumb } from "@/components/manufacturer/portal/batches/bits";
import { RecallPanel } from "@/components/manufacturer/portal/batches/recall-panel";
import { ReleaseButton } from "@/components/manufacturer/portal/batches/release-button";
import { ScanLog } from "@/components/manufacturer/portal/batches/scan-log";
import { BATCH_LABEL, BATCH_PILL, batchState } from "@/components/manufacturer/portal/products/batch-table";
import { InfoNote, PageHeading, StatCard, formatDate, formatNumber } from "@/components/manufacturer/portal/products/bits";
import { PortalTopBar } from "@/components/manufacturer/portal/portal-top-bar";
import { batchReasonLabel } from "@skanproov/validation";
import { getBatch, getBatchStatusDetail, batchCode } from "@/lib/manufacturer/batches";
import { can, getManufacturerContext } from "@/lib/manufacturer/portal";
import { getBatchScanCounts, getBatchScans } from "@/lib/manufacturer/scans";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Batch details", robots: { index: false } };

function Fact({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="mt-1 text-[15px] font-medium text-ink">{value || "—"}</dd>
    </div>
  );
}

export default async function BatchDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [batch, manufacturer] = await Promise.all([getBatch(id), getManufacturerContext()]);
  if (!batch) notFound();
  const [scanCounts, scans] = await Promise.all([getBatchScanCounts(id), getBatchScans(id)]);
  const counts = scanCounts.get(id) ?? { total: batch.codesGenerated, scanned: 0, repeated: 0 };
  const statusDetail = batch.status !== "active" ? await getBatchStatusDetail(id) : null;
  const canRecall = can(manufacturer, "recall_codes");
  const canRelease = can(manufacturer, "release_batches");
  const canGenerate = can(manufacturer, "generate_codes");

  const state = batchState(batch);
  const remaining = batch.units ? Math.max(0, batch.units - batch.codesGenerated) : null;
  const product = [batch.productName, batch.variant].filter(Boolean).join(" · ");
  const disabledReason =
    batch.status !== "active"
      ? "This batch has been recalled, so it cannot be released."
      : batch.codesGenerated === 0
        ? "Generate codes for this batch before releasing it."
        : undefined;

  return (
    <>
      <PortalTopBar title="Batches" />
      <main className="px-5 py-6 sm:px-8">
        <BatchesBreadcrumb current="Batch details" />
        <PageHeading title={`Batch ${batch.batchNumber}`} subtitle={`${product} · ${batchCode(batch.batchNo)}`} />

        <section className="mt-6 rounded-xl border border-line bg-white" aria-label="Batch information">
          <div className="flex items-start justify-between gap-4 p-6">
            <dl className="grid flex-1 gap-x-8 gap-y-5 sm:grid-cols-3">
              <Fact label="Product" value={product} />
              <Fact label="Product SKU" value={batch.sku} />
              <Fact label="Units declared" value={batch.units ? formatNumber(batch.units) : null} />
              <Fact label="Production date" value={formatDate(batch.manufacturedOn)} />
              <Fact label="Expiry date" value={batch.expiresOn ? formatDate(batch.expiresOn) : null} />
              <Fact label="Manufacturing facility" value={batch.facility} />
              <Fact label="Declared by" value={batch.declaredByName} />
              <Fact label="Declared on" value={formatDate(batch.createdAt)} />
              {batch.notes ? <Fact label="Notes" value={batch.notes} /> : null}
            </dl>
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ${BATCH_PILL[state]}`}>
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {BATCH_LABEL[state]}
            </span>
          </div>
        </section>

        {batch.status !== "active" ? (
          <section className="mt-6 rounded-xl border border-danger/30 bg-danger-soft p-6" aria-label={batch.status === "recalled" ? "Recall" : "Revoked"}>
            <h2 className="text-lg font-semibold text-danger">{batch.status === "recalled" ? "This batch is recalled" : "This batch is revoked"}</h2>
            <p className="mt-1 text-sm text-body">
              {batch.status === "recalled"
                ? "Shoppers and retailers who scan its codes are told it has been recalled."
                : "Its codes no longer verify, and this can't be undone."}
            </p>
            {statusDetail ? (
              <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <Fact label="Reason" value={batchReasonLabel(statusDetail.reason)} />
                <Fact label="By" value={[statusDetail.changedByName, statusDetail.changedAt ? formatDate(statusDetail.changedAt) : null].filter(Boolean).join(" · ") || null} />
                <div className="sm:col-span-2"><Fact label="Message shown to shoppers and retailers" value={statusDetail.message} /></div>
                {statusDetail.note ? <div className="sm:col-span-2"><Fact label="Internal note" value={statusDetail.note} /></div> : null}
              </dl>
            ) : null}
          </section>
        ) : null}

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <StatCard value={formatNumber(batch.codesGenerated)} title="Codes generated" note={remaining !== null ? `${formatNumber(remaining)} units awaiting codes` : "No unit count"} />
          <StatCard value={batch.releasedAt ? "Yes" : "No"} title="Released" note={batch.releasedAt ? `On ${formatDate(batch.releasedAt)}` : "Codes do not verify yet"} />
          <StatCard
            value={`${formatNumber(counts.scanned)} of ${formatNumber(counts.total)}`}
            title="Codes scanned"
            note={counts.repeated > 0 ? `${formatNumber(counts.repeated)} scanned again by someone else` : "No repeat scans"}
          />
        </div>

        <ScanLog scans={scans} />

        <section className="mt-6 rounded-xl border border-line bg-white p-6" aria-label="Release">
          <h2 className="text-lg font-semibold text-ink">Release at dispatch</h2>
          {batch.releasedAt ? (
            <p className="mt-2 text-sm text-body">This batch was released on {formatDate(batch.releasedAt)}. Its codes now verify for shoppers and retailers.</p>
          ) : (
            <>
              <p className="mt-2 max-w-xl text-sm text-body">
                Codes in this batch stay inactive until you release it. Release it when the products are dispatched, so a code cannot verify before the product is out.
              </p>
              {canRelease ? (
                <div className="mt-4">
                  <ReleaseButton batchId={batch.id} batchNumber={batch.batchNumber} {...(disabledReason ? { disabledReason } : {})} />
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted">Releasing is done by an Administrator or a Compliance Officer.</p>
              )}
            </>
          )}
        </section>

        {canRecall && batch.status !== "revoked" ? (
          <section className="mt-6 rounded-xl border border-line bg-white p-6" aria-label="Recall or revoke">
            <h2 className="text-lg font-semibold text-ink">Recall or revoke</h2>
            <p className="mt-2 max-w-xl text-sm text-body">
              {batch.status === "recalled"
                ? "Lift the recall if it was a mistake, or revoke the batch for good."
                : batch.releasedAt
                  ? "Recall the batch if there is a problem with the product (a recall can be lifted). Revoke it if its codes can no longer be trusted (this is final)."
                  : "This batch isn't released yet, so only revoking applies. Revoking is final."}
            </p>
            <div className="mt-4">
              <RecallPanel batchId={batch.id} batchNumber={batch.batchNumber} status={batch.status} released={Boolean(batch.releasedAt)} />
            </div>
          </section>
        ) : null}

        <div className="mt-5 flex items-center gap-4">
          <Link href={site.manufacturer.batches} className="text-[13px] text-body hover:underline">
            Back to all batches
          </Link>
          <Link href={`${site.manufacturer.products}/${batch.productId}`} className="text-[13px] text-body hover:underline">
            View product
          </Link>
        </div>
        {canGenerate && !batch.releasedAt && batch.status === "active" && remaining !== null && remaining > 0 ? (
          <div className="mt-6">
            <Link
              href={`${site.manufacturer.codes}?batch=${batch.id}`}
              className="inline-flex h-12 items-center rounded-xl bg-retail px-5 text-[15px] font-semibold text-white transition hover:bg-retail-dark"
            >
              Generate codes
            </Link>
          </div>
        ) : null}
        <InfoNote>Codes are generated per batch, one for every unit, and start to verify when you release the batch.</InfoNote>
      </main>
    </>
  );
}
