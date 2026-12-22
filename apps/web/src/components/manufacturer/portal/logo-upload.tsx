"use client";

import { PRODUCT_IMAGE_BUCKET, PRODUCT_IMAGE_MAX_BYTES, PRODUCT_IMAGE_TYPES } from "@skanproov/validation";
import { useRef, useState } from "react";
import { productImageUrl } from "@/lib/manufacturer/product-shared";
import { createClient } from "@/lib/supabase/browser";

/** Redraws the picture as a PNG no larger than 512px, the form the label printer can use. */
async function toPng(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/png"));
}

/** Picks a logo, uploads it to the company's folder and reports its path (null when removed). */
export function LogoUpload({
  manufacturerId,
  label,
  hint,
  path,
  disabled = false,
  onChange,
}: {
  manufacturerId: string;
  label: string;
  hint: string;
  path: string | null;
  disabled?: boolean;
  onChange: (path: string | null) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = productImageUrl(path);

  async function choose(file: File) {
    setError(null);
    if (!(PRODUCT_IMAGE_TYPES as readonly string[]).includes(file.type)) return setError("Use a JPG, PNG or WebP picture.");
    if (file.size > PRODUCT_IMAGE_MAX_BYTES) return setError("That picture is too big. The limit is 2 MB.");
    setUploading(true);
    try {
      const target = `${manufacturerId}/logo-${crypto.randomUUID()}.png`;
      const { error: failed } = await createClient()
        .storage.from(PRODUCT_IMAGE_BUCKET)
        .upload(target, await toPng(file), { contentType: "image/png" });
      if (failed) throw failed;
      onChange(target);
    } catch {
      setError("We couldn't upload that logo. Please try again.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="grid size-24 shrink-0 place-items-center rounded-xl border border-line bg-white p-2">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- pictures come from storage, not from the app bundle
          <img src={url} alt={label} className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-xs text-muted">No logo</span>
        )}
      </div>
      <div>
        <p className="text-base font-medium text-ink">{label}</p>
        <p className="mt-0.5 max-w-md text-sm text-muted">{hint}</p>
        {disabled ? null : (
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
              className="h-10 rounded-lg border border-retail bg-white px-4 text-sm font-semibold text-retail-dark transition hover:bg-retail-soft disabled:opacity-60"
            >
              {uploading ? "Uploading…" : path ? "Replace logo" : "Upload logo"}
            </button>
            {path ? (
              <button type="button" onClick={() => onChange(null)} className="text-sm font-semibold text-danger hover:underline">
                Remove
              </button>
            ) : null}
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              tabIndex={-1}
              aria-label={`Upload ${label.toLowerCase()}`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void choose(file);
              }}
            />
          </div>
        )}
        {error ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
