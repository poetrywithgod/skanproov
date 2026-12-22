"use client";

import { useState } from "react";
import { saveCompanyLogoAction } from "@/app/manufacturer/(portal)/settings/actions";
import { LogoUpload } from "@/components/manufacturer/portal/logo-upload";

/** The company logo, saved as soon as it is chosen or removed. */
export function CompanyLogo({ manufacturerId, initialPath, canEdit }: { manufacturerId: string; initialPath: string | null; canEdit: boolean }) {
  const [path, setPath] = useState(initialPath);
  const [message, setMessage] = useState<string | null>(null);

  async function save(next: string | null) {
    setMessage(null);
    const result = await saveCompanyLogoAction(next).catch(() => ({ ok: false as const }));
    if (!result.ok) return setMessage("We couldn't save the logo. Please try again.");
    setPath(next);
    setMessage("Logo saved.");
  }

  return (
    <section className="mb-6 rounded-xl border border-line bg-white p-6" aria-label="Company logo">
      <LogoUpload
        manufacturerId={manufacturerId}
        label="Company logo"
        hint="Printed in the middle of your QR codes when a product has no logo of its own. Add it before you generate codes."
        path={path}
        disabled={!canEdit}
        onChange={(next) => void save(next)}
      />
      {message ? (
        <p role="status" className="mt-3 text-sm text-body">
          {message}
        </p>
      ) : null}
    </section>
  );
}
