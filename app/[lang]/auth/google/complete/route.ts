import { after, NextResponse } from "next/server";

import { defaultLocale, localizeHref, pathLocale, type Locale } from "@/i18n/config";
import { SIGNUP_COOKIE, isFirstSignIn } from "@/lib/analytics/client";
import { readSourceCookie, saveAcquisition } from "@/lib/analytics/server";
import { sendWelcomeEmailIfNew } from "@/lib/email/welcome-email";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// Keeps the visitor's language: this address is "/es/…" for Spanish, and a `next` that names a language keeps its own.
const inLanguage = (path: string, locale: Locale) => localizeHref(path, pathLocale(path) === defaultLocale ? locale : pathLocale(path));

/** The last step of Google sign-in: sends new accounts the welcome email, as /auth/callback does, then moves on to the page they were on. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = pathLocale(url.pathname);
  const requestedNext = url.searchParams.get("next") ?? "/";
  const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/";

  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL(localizeHref("/login?error=oauth", locale), url.origin));

  const source = await readSourceCookie();
  after(() => sendWelcomeEmailIfNew(user).catch((emailError) => console.error("Welcome email failed", emailError)));
  after(() => saveAcquisition(user, source));
  const response = NextResponse.redirect(new URL(inLanguage(next, locale), url.origin));
  // A new account: the page they land on reports it as a sign-up (only with their consent to analytics).
  if (isFirstSignIn(user)) response.cookies.set(SIGNUP_COOKIE, "google", { path: "/", maxAge: 3600, sameSite: "lax", secure: url.protocol === "https:" });
  return response;
}
