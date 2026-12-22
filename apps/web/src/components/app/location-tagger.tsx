"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/browser";

/**
 * Asks the browser for the device's location and attaches it to this scan. The browser shows its own
 * permission prompt. If it is refused, the scan is still logged, without a location.
 */
export function LocationTagger({ code, device }: { code: string; device: string | null }) {
  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          await createClient().rpc("attach_scan_location", {
            p_code: code,
            p_lat: position.coords.latitude,
            p_lng: position.coords.longitude,
            p_device: device,
          });
        } catch {
          // Location is a bonus; never disturb the result screen.
        }
      },
      () => {},
      { maximumAge: 60_000, timeout: 10_000 },
    );
  }, [code, device]);

  return null;
}
