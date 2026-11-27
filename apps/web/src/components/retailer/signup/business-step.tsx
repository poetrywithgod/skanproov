"use client";

import { useState, type FormEvent } from "react";
import { STORE_TYPES, retailerApplicationSchema } from "@skanproov/validation";
import { z } from "zod";
import { PrimaryButton } from "@/components/auth/primary-button";
import { submitApplicationAction } from "@/app/retailer/actions";
import { NIGERIA_LGAS, NIGERIA_STATES } from "@/lib/nigeria-lgas";
import { Field, SelectRounded } from "./fields";

type Name = "business" | "rcNumber" | "storeType" | "contactName" | "address" | "state" | "lga";
type Errors = Partial<Record<Name, string>>;

export type Submitted = {
  business: string;
  storeType: string;
  rcNumber: string;
  address: string;
  lga: string;
  state: string;
};

export function BusinessStep({ onDone }: { onDone: (submitted: Submitted) => void }) {
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [storeType, setStoreType] = useState("");
  const [state, setState] = useState("");
  const [lga, setLga] = useState("");

  const lgas = state ? (NIGERIA_LGAS[state] ?? []) : [];
  const rcOptional = storeType === "Open market stall";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const data = new FormData(event.currentTarget);
    const input = {
      business: data.get("business"),
      rcNumber: data.get("rcNumber") ?? "",
      storeType,
      contactName: data.get("contactName"),
      address: data.get("address"),
      state,
      lga,
    };
    const parsed = retailerApplicationSchema.safeParse(input);
    if (!parsed.success) {
      const f = z.flattenError(parsed.error).fieldErrors;
      const next: Errors = {
        business: f.business?.[0],
        rcNumber: f.rcNumber?.[0],
        storeType: f.storeType?.[0],
        contactName: f.contactName?.[0],
        address: f.address?.[0],
        state: f.state?.[0],
        lga: f.lga?.[0],
      };
      setErrors(next);
      const first = (Object.keys(next) as Name[]).find((k) => next[k]);
      if (first) event.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const result = await submitApplicationAction(parsed.data);
      if (result.ok) {
        onDone({
          business: parsed.data.business,
          storeType: parsed.data.storeType,
          rcNumber: parsed.data.rcNumber,
          address: parsed.data.address,
          lga: parsed.data.lga,
          state: parsed.data.state,
        });
        return;
      }
      setErrors(result.fields ?? {});
      setFormError(result.message ?? null);
    } catch {
      setFormError("Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <h1 className="sr-only">Set up your business</h1>
      <div className="mt-9 space-y-7 sm:mt-10">
        <Field
          label="Business Name"
          name="business"
          autoComplete="organization"
          placeholder="Olumide Supermarket"
          error={errors.business}
        />
        <Field
          label="Business registration number (RC number)"
          name="rcNumber"
          placeholder="RC 000000"
          hint={rcOptional ? "Optional for open market stalls." : undefined}
          error={errors.rcNumber}
        />

        <div className="grid gap-7 sm:grid-cols-2 sm:gap-5">
          <SelectRounded
            label="Business type"
            name="storeType"
            placeholder="Select business type"
            options={STORE_TYPES}
            value={storeType}
            onChange={(e) => setStoreType(e.target.value)}
            error={errors.storeType}
          />
          <Field
            label="Contact Person"
            name="contactName"
            autoComplete="name"
            placeholder="Full name"
            error={errors.contactName}
          />
        </div>

        <Field
          label="Business Address"
          name="address"
          autoComplete="street-address"
          placeholder="Street address"
          error={errors.address}
        />

        <div className="grid gap-7 sm:grid-cols-2 sm:gap-5">
          <SelectRounded
            label="State"
            name="state"
            placeholder="State"
            options={NIGERIA_STATES}
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setLga("");
            }}
            error={errors.state}
          />
          <SelectRounded
            label="Local Government Area"
            name="lga"
            placeholder={state ? "Select LGA" : "Choose a state first"}
            options={lgas}
            value={lga}
            disabled={!state}
            onChange={(e) => setLga(e.target.value)}
            error={errors.lga}
          />
        </div>
      </div>

      {/* DEFERRED(D25): approval e-mails need custom SMTP. */}
      <p className="mt-9 rounded-2xl bg-brand-soft px-5 py-4 text-base leading-snug text-ink">
        After you submit, your application is reviewed by SKANPROOV. We will email you when it is
        approved, or if we need more information.
      </p>

      {formError ? (
        <p
          role="alert"
          className="mt-5 rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        >
          {formError}
        </p>
      ) : null}

      <PrimaryButton type="submit" pending={pending} className="mx-auto mt-7 w-full sm:w-[78%]">
        Submit for Review
      </PrimaryButton>
    </form>
  );
}
