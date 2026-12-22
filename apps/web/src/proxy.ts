import type { NextRequest } from "next/server";
import { DEVICE_COOKIE } from "@/lib/device";
import { updateSession } from "@/lib/supabase/session";

export async function proxy(request: NextRequest) {
  const needsDevice = request.nextUrl.pathname.startsWith("/verify") && !request.cookies.get(DEVICE_COOKIE);
  const device = needsDevice ? crypto.randomUUID() : null;
  // Set on the request too, so the first scan already sees it.
  if (device) request.cookies.set(DEVICE_COOKIE, device);

  const response = await updateSession(request);
  if (device) {
    response.cookies.set(DEVICE_COOKIE, device, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 400,
    });
  }
  return response;
}

export const config = {
  // Everything except static files and image assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
