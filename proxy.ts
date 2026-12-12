import type { NextRequest } from "next/server";

import { refreshAuthSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return refreshAuthSession(request);
}

export const config = {
  matcher: [{
    // Skipped for files, and for public data that is the same for everyone: running here would cost an extra function
    // call each time, and a refreshed-session cookie on the response would stop the CDN from sharing it.
    source: "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|api/templates$|api/templates/related$|api/categories$|api/sets$|api/search/log$|api/dropbox/content$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|mp3|json|ico|txt|xml)$).*)",
    // Only for requests that carry a Supabase session cookie. Signed-out visitors have no session to refresh and
    // no device to check, so nothing runs (or is billed) for them. The value must match the whole Cookie header.
    has: [{ type: "header", key: "cookie", value: ".*sb-.*" }],
  }],
};
