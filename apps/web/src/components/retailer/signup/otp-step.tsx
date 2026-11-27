"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { OTP_LENGTH, otpSchema } from "@skanproov/validation";
import { PrimaryButton } from "@/components/auth/primary-button";
import { resendSignupCode, verifySignupCode } from "@/lib/auth-client";

// DEFERRED(D24, D25): the code is e-mailed, not sent by SMS, and needs custom SMTP to carry a code.
/** How long a code lasts, and how long before another can be requested. Set the code lifetime to match in Supabase (see supabase/README.md). */
const CODE_LIFETIME_S = 30 * 60;
const RESEND_AFTER_S = 60;

const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

export function OtpStep({
  email,
  onVerified,
  onChangeEmail,
}: {
  email: string;
  onVerified: () => void;
  onChangeEmail: () => void;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sending, setSending] = useState(false);
  const sentAt = useRef(Date.now());
  const [now, setNow] = useState(() => Date.now());
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsed = Math.floor((now - sentAt.current) / 1000);
  const expiresIn = Math.max(0, CODE_LIFETIME_S - elapsed);
  const resendIn = Math.max(0, RESEND_AFTER_S - elapsed);

  const focusBox = useCallback((index: number) => {
    boxes.current[Math.min(Math.max(index, 0), OTP_LENGTH - 1)]?.focus();
  }, []);

  function setDigit(index: number, value: string) {
    setDigits((current) => current.map((d, i) => (i === index ? value : d)));
  }

  function onInput(index: number, raw: string) {
    const typed = raw.replace(/\D/g, "");
    if (!typed) {
      setDigit(index, "");
      return;
    }
    if (typed.length > 1) {
      fill(typed, index);
      return;
    }
    setDigit(index, typed);
    if (index < OTP_LENGTH - 1) focusBox(index + 1);
  }

  /** Spreads pasted (or auto-filled) digits across the boxes. */
  function fill(text: string, from = 0) {
    const chars = text
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH - from)
      .split("");
    if (!chars.length) return;
    setDigits((current) =>
      current.map((d, i) => (i >= from && i - from < chars.length ? (chars[i - from] ?? d) : d)),
    );
    focusBox(from + chars.length);
  }

  function onKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index]) {
      event.preventDefault();
      setDigit(Math.max(index - 1, 0), "");
      focusBox(index - 1);
    } else if (event.key === "ArrowLeft") {
      focusBox(index - 1);
    } else if (event.key === "ArrowRight") {
      focusBox(index + 1);
    }
  }

  function onPaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    fill(event.clipboardData.getData("text"), index);
  }

  async function verify() {
    setError(null);
    setNotice(null);
    const code = digits.join("");
    const parsed = otpSchema.safeParse(code);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter the code");
      return;
    }
    if (expiresIn === 0) {
      setError("That code has expired. Request a new one.");
      return;
    }
    setPending(true);
    try {
      const result = await verifySignupCode(email, parsed.data);
      if (result.ok) {
        onVerified();
        return;
      }
      setError(result.message);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    if (resendIn > 0 || sending) return;
    setError(null);
    setNotice(null);
    setSending(true);
    try {
      const result = await resendSignupCode(email);
      if (result.ok) {
        sentAt.current = Date.now();
        setNow(Date.now());
        setDigits(Array(OTP_LENGTH).fill(""));
        setNotice("We sent you a new code.");
        focusBox(0);
      } else {
        setError(result.message);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <h1 className="text-[22px] font-medium tracking-normal text-ink">Enter the code we sent</h1>
      <p className="mt-1.5 break-words text-base text-body">
        We sent a {OTP_LENGTH}-digit code to <span className="font-medium text-ink">{email}</span>.
      </p>

      <div className="mx-auto mt-14 max-w-[480px]">
        <div className="flex justify-center gap-2 sm:gap-3.5">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                boxes.current[index] = el;
              }}
              value={digit}
              onChange={(e) => onInput(index, e.target.value)}
              onKeyDown={(e) => onKeyDown(index, e)}
              onPaste={(e) => onPaste(index, e)}
              onFocus={(e) => e.currentTarget.select()}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
              aria-invalid={error ? true : undefined}
              autoFocus={index === 0}
              className={`h-14 w-11 rounded-xl border bg-white text-center text-xl font-medium text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15 sm:h-[72px] sm:w-[72px] sm:rounded-2xl sm:text-2xl ${
                error ? "border-danger" : "border-[#8c9a92]"
              }`}
            />
          ))}
        </div>
        <p className="mt-2.5 text-center text-[15px] text-ink" aria-live="off">
          {expiresIn > 0 ? `Code expires in ${clock(expiresIn)}` : "This code has expired"}
        </p>

        <div aria-live="polite" className="mt-4 min-h-6 text-center text-sm">
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : notice ? (
            <p className="text-brand">{notice}</p>
          ) : null}
        </div>

        <PrimaryButton
          type="button"
          onClick={verify}
          pending={pending}
          className="mx-auto mt-8 w-full sm:w-[78%]"
        >
          Verify &amp; Continue
        </PrimaryButton>

        <p className="mt-3 text-center text-[15px]">
          <button
            type="button"
            onClick={resend}
            disabled={resendIn > 0 || sending}
            className="font-medium text-brand hover:text-brand-deep disabled:cursor-not-allowed disabled:text-brand/60"
          >
            Resend Code
          </button>
          {resendIn > 0 ? (
            <span className="ml-3 text-[13px] text-ink">available in {clock(resendIn)}</span>
          ) : null}
        </p>

        <p className="mt-12 text-center text-[15px]">
          <button
            type="button"
            onClick={onChangeEmail}
            className="font-medium text-brand hover:text-brand-deep"
          >
            Change e-mail address
          </button>
        </p>
      </div>
    </div>
  );
}
