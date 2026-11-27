"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { retailerAccountSchema } from "@skanproov/validation";
import { z } from "zod";
import { PrimaryButton } from "@/components/auth/primary-button";
import { signUpRetailer } from "@/lib/auth-client";
import { site } from "@/lib/site";
import { Field, PasswordFieldRounded } from "./fields";

type Name = "email" | "phone" | "password" | "confirmPassword" | "agree";
type Errors = Partial<Record<Name, string>>;

export function AccountStep({
  defaults,
  onDone,
}: {
  defaults: { email: string; phone: string };
  /** `confirm` means a code was e-mailed; `account` means there is already a session (no confirmation needed). */
  onDone: (result: { email: string; phone: string; next: "confirm" | "account" }) => void;
}) {
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const data = new FormData(event.currentTarget);
    const parsed = retailerAccountSchema.safeParse({
      email: data.get("email"),
      phone: data.get("phone"),
      password: data.get("password"),
      confirmPassword: data.get("confirmPassword"),
      agree: data.get("agree") === "on",
    });
    if (!parsed.success) {
      const f = z.flattenError(parsed.error).fieldErrors;
      setErrors({
        email: f.email?.[0],
        phone: f.phone?.[0],
        password: f.password?.[0],
        confirmPassword: f.confirmPassword?.[0],
        agree: f.agree?.[0],
      });
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const result = await signUpRetailer(parsed.data);
      if (!result.ok) {
        setFormError(result.message);
        return;
      }
      onDone({
        email: parsed.data.email,
        phone: parsed.data.phone,
        next: result.next === "account" ? "account" : "confirm",
      });
    } catch {
      setFormError("Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <h1 className="text-[22px] font-medium tracking-normal text-ink">
        Create Your Retailer Account
      </h1>
      <p className="mt-1.5 text-base text-body">
        We will send a one-time code to confirm your e-mail address.
      </p>

      <div className="mt-8 space-y-6">
        <Field
          label="Email Address"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="example@gmail.com"
          defaultValue={defaults.email}
          error={errors.email}
        />
        <Field
          label="Phone Number"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0803-456-1234"
          defaultValue={defaults.phone}
          error={errors.phone}
        />
        <PasswordFieldRounded
          label="Password"
          name="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          error={errors.password}
        />
        <PasswordFieldRounded
          label="Confirm Password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          error={errors.confirmPassword}
        />

        <div>
          <label className="flex cursor-pointer items-center gap-4 text-[15px] text-ink">
            <input
              type="checkbox"
              name="agree"
              aria-invalid={errors.agree ? true : undefined}
              className="size-6 shrink-0 cursor-pointer appearance-none rounded-md border-2 border-brand bg-white checked:bg-brand checked:bg-[url('data:image/svg+xml;utf8,<svg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22white%22%20stroke-width=%223.5%22%20stroke-linecap=%22round%22%20stroke-linejoin=%22round%22><path%20d=%22m5%2012.5%205%205L20%207%22/></svg>')] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            />
            {/* DEFERRED(D27): not linked until the Terms and Privacy pages exist. */}
            I agree to the Terms of Use and Privacy Policy
          </label>
          {errors.agree ? (
            <p role="alert" className="mt-1.5 text-sm text-danger">
              {errors.agree}
            </p>
          ) : null}
        </div>
      </div>

      {formError ? (
        <p
          role="alert"
          className="mt-6 rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        >
          {formError}
        </p>
      ) : null}

      <PrimaryButton type="submit" pending={pending} className="mx-auto mt-10 w-full sm:w-[72%]">
        Create an account
      </PrimaryButton>
      <p className="mt-5 text-center text-[15px] text-ink">
        Already registered?{" "}
        <Link
          href={`${site.links.login}?as=retailer`}
          className="text-brand underline underline-offset-2 hover:text-brand-deep"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
