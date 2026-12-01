import type { NextRequest } from "next/server";

import { refreshAuthSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return refreshAuthSession(request);
}

export const config = {
  // Skipped for files, and for public data that is the same for everyone: running here would cost an extra function
  // call each time, and a refreshed-session cookie on the response would stop the CDN from sharing it.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|api/templates$|api/templates/related$|api/categories$|api/search/log$|api/dropbox/content$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|mp3|json|ico)$).*)"],
};
