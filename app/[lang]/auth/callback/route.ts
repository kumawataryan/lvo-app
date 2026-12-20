import { after, NextResponse } from "next/server";

import { defaultLocale, localizeHref, pathLocale, type Locale, stripLocale } from "@/i18n/config";
import { SIGNUP_COOKIE, isFirstSignIn } from "@/lib/analytics/client";
import { readSourceCookie, saveAcquisition } from "@/lib/analytics/server";
import { sendWelcomeEmailIfNew } from "@/lib/email/welcome-email";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// Keeps the visitor's language: this address is "/es/…" for Spanish, and a `next` that names a language keeps its own.
const inLanguage = (path: string, locale: Locale) => localizeHref(path, pathLocale(path) === defaultLocale ? locale : pathLocale(path));

export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = pathLocale(url.pathname);
  const code = url.searchParams.get("code");
  const requestedNext = url.searchParams.get("next") ?? "/";
  const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/";

  if (code) {
    const supabase = await createSupabaseAuthServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(new URL(inLanguage(next, locale), url.origin));
      // Welcome emails go out after the redirect so sign-in isn't delayed. Password resets are skipped.
      if (!stripLocale(next).startsWith("/auth/reset-password")) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const source = await readSourceCookie();
          after(() => sendWelcomeEmailIfNew(user).catch((emailError) => console.error("Welcome email failed", emailError)));
          after(() => saveAcquisition(user, source));
          // A new Google account: the page they land on reports it as a sign-up. Accounts made with an email were
          // reported when the form was sent (see the sign-in form).
          if (user.app_metadata?.provider === "google" && isFirstSignIn(user)) response.cookies.set(SIGNUP_COOKIE, "google", { path: "/", maxAge: 3600, sameSite: "lax", secure: url.protocol === "https:" });
        }
      }
      return response;
    }
  }

  return NextResponse.redirect(new URL(localizeHref("/login?error=oauth", locale), url.origin));
}
