"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AccountStep } from "./account-step";
import { BusinessStep, type Submitted } from "./business-step";
import { OtpStep } from "./otp-step";
import { ReviewStep, type ReviewSummary } from "./review-step";
import { Stepper } from "./stepper";

type Step = 1 | 2 | 3 | 4;

/**
 * The four steps of the retailer sign-up: create the account, confirm the e-mail with a code,
 * describe the business, then wait for review. The server decides where to start (a person who is
 * already signed in, or already applied, is not sent back to the beginning).
 */
export function SignupWizard({
  initialStep,
  summary,
}: {
  initialStep: Step;
  summary: ReviewSummary | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialStep);
  const [draft, setDraft] = useState({ email: "", phone: "" });
  const [submitted, setSubmitted] = useState<ReviewSummary | null>(summary);

  function onApplied(s: Submitted) {
    setSubmitted({
      business: s.business,
      storeType: s.storeType,
      rcNumber: s.rcNumber || null,
      address: s.address,
      place: `${s.lga}, ${s.state}`,
      status: "pending",
    });
    setStep(4);
    router.refresh();
    window.scrollTo({ top: 0 });
  }

  return (
    <div>
      <Stepper step={step} />
      <div className="mt-10 sm:mt-12">
        {step === 1 ? (
          <AccountStep
            defaults={draft}
            onDone={({ email, phone, next }) => {
              setDraft({ email, phone });
              setStep(next === "account" ? 3 : 2);
            }}
          />
        ) : null}
        {step === 2 ? (
          <OtpStep
            email={draft.email}
            onVerified={() => setStep(3)}
            onChangeEmail={() => setStep(1)}
          />
        ) : null}
        {step === 3 ? <BusinessStep onDone={onApplied} /> : null}
        {step === 4 && submitted ? <ReviewStep summary={submitted} /> : null}
      </div>
    </div>
  );
}
