import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { ResultView } from "@/components/app/result-view";
import { getAds } from "@/lib/ads";
import { DEVICE_COOKIE } from "@/lib/device";
import { getCurrentUser } from "@/lib/supabase/user";
import { getCodeLinks, verifyCode } from "@/lib/verify";

/** Chat apps and crawlers open links to draw a preview. That is not a scan. */
const PREVIEW_AGENTS = /bot|crawler|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|twitter|linkedin|skype/i;

export const metadata: Metadata = { title: "Verification result", robots: { index: false } };

/** Public: anyone can verify a product without an account. */
export default async function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = decodeURIComponent(raw);
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const device = cookieStore.get(DEVICE_COOKIE)?.value ?? null;
  const record = !headerList.has("next-router-prefetch") && !PREVIEW_AGENTS.test(headerList.get("user-agent") ?? "");
  const [result, ads, user] = await Promise.all([
    verifyCode(code, { device, record }),
    getAds("result_top"),
    getCurrentUser().catch(() => null),
  ]);
  const links = result.status === "genuine" ? await getCodeLinks(code) : null;
  // Everyone is asked for their location, except a signed-in person who turned it off.
  return (
    <ResultView code={code} result={result} ads={ads} signedIn={Boolean(user)} links={links} geotag={record && (user?.geotagScans ?? true)} device={device} />
  );
}
