"use client";

import { useId, useState, type ComponentProps } from "react";

/** Form controls for the retailer sign-up, drawn from the sign-up designs (taller, rounder fields). */

const controlClass =
  "block h-[52px] w-full rounded-2xl border bg-white px-5 text-[15px] outline-none transition " +
  "placeholder:text-field-placeholder focus:border-brand focus:ring-4 focus:ring-brand/15 " +
  "disabled:cursor-not-allowed disabled:opacity-60";

type Common = { label: string; error?: string | undefined; hint?: string | undefined };

function Shell({
  id,
  label,
  error,
  hint,
  children,
}: Common & { id: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-2 block text-base font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error ? <p className="mt-1.5 text-[13px] text-muted">{hint}</p> : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const borderFor = (error: string | undefined) => (error ? "border-danger" : "border-[#8c9a92]");

export function Field({
  label,
  error,
  hint,
  className,
  ...props
}: Common & Omit<ComponentProps<"input">, "id">) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <input
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${controlClass} text-ink ${borderFor(error)} ${className ?? ""}`}
      />
    </Shell>
  );
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {off ? <path d="m3 3 18 18" /> : null}
    </svg>
  );
}

export function PasswordFieldRounded({
  label,
  error,
  hint,
  className,
  ...props
}: Common & Omit<ComponentProps<"input">, "id" | "type">) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <div className="relative">
        <input
          {...props}
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${controlClass} pr-14 text-ink ${borderFor(error)} ${className ?? ""}`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-14 items-center justify-center rounded-r-2xl text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand"
        >
          <EyeIcon off={!visible} />
        </button>
      </div>
    </Shell>
  );
}

function Chevron() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

type SelectProps = Common &
  Omit<ComponentProps<"select">, "id" | "children"> & {
    placeholder: string;
    options: readonly string[];
  };

export function SelectRounded({
  label,
  error,
  hint,
  placeholder,
  options,
  className,
  value,
  ...props
}: SelectProps) {
  const id = useId();
  const empty = value === "" || value === undefined;
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <div className="relative">
        <select
          {...props}
          value={value}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${controlClass} appearance-none pr-12 ${empty ? "text-field-placeholder" : "text-ink"} ${borderFor(error)} ${className ?? ""}`}
        >
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o} value={o} className="text-ink">
              {o}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute inset-y-0 right-5 flex items-center text-ink">
          <Chevron />
        </span>
      </div>
    </Shell>
  );
}
