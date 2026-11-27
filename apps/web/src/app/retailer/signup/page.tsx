import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupShell } from "@/components/retailer/signup/signup-shell";
import { SignupWizard } from "@/components/retailer/signup/signup-wizard";
import type { ReviewSummary } from "@/components/retailer/signup/review-step";
import { getRetailerContext } from "@/lib/retailer/data";
import { site } from "@/lib/site";
import { getCurrentUser } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Register as a retailer" };

/**
 * Retailer sign-up. Starts at the beginning for a guest, at the business details for someone who
 * has an account but no shop yet (for example after confirming their e-mail), and at the review
 * for someone who has already applied.
 */
export default async function RetailerSignupPage() {
  const user = await getCurrentUser();
  if (user?.accountType === "manufacturer") redirect(site.manufacturer.home);

  const shop = user ? await getRetailerContext() : null;

  let summary: ReviewSummary | null = null;
  if (shop) {
    const branch = shop.branches[0];
    summary = {
      business: shop.businessName,
      storeType: shop.storeType,
      rcNumber: shop.rcNumber,
      address: branch?.address ?? "",
      place: branch?.city ?? "",
      status: shop.activeBranch ? "approved" : (branch?.status ?? "pending"),
    };
  }

  const initialStep = shop ? 4 : user ? 3 : 1;

  return (
    <SignupShell>
      <SignupWizard initialStep={initialStep} summary={summary} />
    </SignupShell>
  );
}
