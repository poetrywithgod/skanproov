import { redirect } from "next/navigation";
import { site } from "@/lib/site";

/** The shop details are now step 3 of the sign-up, which also knows where to resume. */
export default function RegisterShopPage() {
  redirect(site.retailer.signup);
}
