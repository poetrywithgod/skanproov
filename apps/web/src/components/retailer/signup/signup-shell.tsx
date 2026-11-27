import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

const POINTS = [
  "See where your products are scanned",
  "Respond to fraud cases on your batches",
  "Connect with verified retailers",
] as const;

/** Split layout of the retailer sign-up: logo and promise on the left, the step card on the right. */
export function SignupShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[34.5fr_65.5fr]">
      <aside className="flex flex-col">
        <div className="bg-white px-6 py-4 lg:px-10 lg:py-6">
          <Logo className="h-14 lg:h-[84px]" />
        </div>
        <div className="flex-1 bg-brand px-6 py-6 text-white lg:flex lg:flex-col lg:justify-center lg:px-14 lg:py-16">
          <h2 className="text-[26px] font-normal leading-tight tracking-normal lg:text-[34px]">
            Protect Your Goods from Counterfeits
          </h2>
          <ul className="mt-5 hidden space-y-5 text-lg sm:block lg:mt-10">
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-4">
                <span className="size-3.5 shrink-0 rounded-full bg-white" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section className="flex items-start justify-center bg-surface-soft px-4 py-8 sm:px-8 lg:items-center lg:px-12 lg:py-12">
        <div className="w-full max-w-[740px] rounded-[28px] bg-white px-5 py-8 sm:px-10 sm:py-11">
          {children}
        </div>
      </section>
    </main>
  );
}
