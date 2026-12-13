import { NextResponse } from "next/server";

import { INVITE_COOKIE, INVITE_COOKIE_SECONDS, readInviteVisit, writeInviteVisit } from "@/lib/invites/shared";

// Keeps the link a new person came from, then continues their setup. Needed when they confirm their email in another
// browser than the one they signed up in: the shared page is then the first page this browser sees.
export function GET(request: Request) {
  const url = new URL(request.url);
  const visit = readInviteVisit(url.searchParams.get("visit"));
  const response = NextResponse.redirect(new URL("/onboarding", url.origin));
  if (visit) response.cookies.set(INVITE_COOKIE, writeInviteVisit(visit), { path: "/", maxAge: INVITE_COOKIE_SECONDS, sameSite: "lax", secure: url.protocol === "https:" });
  return response;
}
