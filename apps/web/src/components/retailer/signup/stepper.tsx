export const SIGNUP_STEPS = [
  "Create Account",
  "Verify OTP",
  "Let's Set Up Your Business",
  "Review",
] as const;

/** The four-step progress bar across the top of the retailer sign-up card. */
export function Stepper({ step }: { step: 1 | 2 | 3 | 4 }) {
  return (
    <div>
      <ol className="grid grid-cols-4 gap-2.5 sm:gap-5" aria-label="Sign-up progress">
        {SIGNUP_STEPS.map((label, index) => {
          const n = index + 1;
          const current = n === step;
          return (
            <li key={label} aria-current={current ? "step" : undefined}>
              <div className={`h-1.5 rounded-full ${current ? "bg-brand" : "bg-[#9bb4a7]"}`} />
              <div className="mt-3 flex items-center gap-2">
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium text-white ${
                    current ? "bg-brand" : "bg-[#9bb4a7]"
                  }`}
                >
                  {n}
                </span>
                <span
                  className={`hidden min-w-0 text-[13px] leading-tight sm:inline ${current ? "font-medium text-ink" : "text-[#8ea89a]"}`}
                >
                  {label}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-sm font-medium text-ink sm:hidden">
        Step {step} of 4: {SIGNUP_STEPS[step - 1]}
      </p>
    </div>
  );
}
