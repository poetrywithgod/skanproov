"use client";

import { useState } from "react";
import { Modal } from "@/components/admin/fraud/modal";
import { DownloadIcon, EyeIcon } from "@/components/admin/icons";

const IMAGE = /\.(png|jpe?g|webp|gif)$/i;

/** The Preview button and its pop-up: the document on a light panel, with Close and Download. */
export function DocumentPreview({ title, note, fileName, path }: { title: string; note: string; fileName: string; path: string }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const q = new URLSearchParams({ path }).toString();
  const src = `/admin/applications/document?${q}`;
  const type = (fileName.split(".").pop() ?? "").toUpperCase();
  const isImage = IMAGE.test(fileName);
  const isPdf = /\.pdf$/i.test(fileName);

  return (
    <>
      <button type="button" onClick={() => { setFailed(false); setOpen(true); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3.5 text-sm font-medium text-retail-dark hover:bg-pill">
        <EyeIcon className="size-4" />
        Preview
      </button>
      {open ? (
        <Modal title={title} tag={type} wide onClose={() => setOpen(false)}>
          <div className="grid min-h-[320px] place-items-center rounded-xl bg-surface-soft p-4">
            {failed ? (
              <p role="alert" className="text-sm text-body">This file could not be loaded. Try Download.</p>
            ) : isImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed link, so next/image would only add a proxy
              <img src={src} alt={title} onError={() => setFailed(true)} className="max-h-[60dvh] max-w-full rounded-lg object-contain" />
            ) : isPdf ? (
              <iframe src={src} title={title} className="h-[60dvh] w-full rounded-lg bg-white" />
            ) : (
              <p className="text-sm text-body">A preview isn&apos;t available for this file type. Use Download.</p>
            )}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-sm text-ink">{note}</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setOpen(false)} className="h-11 rounded-xl border border-line px-5 text-sm font-medium text-retail-dark hover:bg-pill">
                Close
              </button>
              <a href={`${src}&download=1`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-retail px-5 text-sm font-medium text-white hover:bg-retail-dark">
                <DownloadIcon className="size-[18px]" />
                Download
              </a>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
