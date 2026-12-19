import type { EmailOtpType } from "@supabase/supabase-js";
import { after, NextResponse } from "next/server";

import { defaultLocale, localizeHref, pathLocale, type Locale } from "@/i18n/config";
import { readSourceCookie, saveAcquisition } from "@/lib/analytics/server";
import { sendWelcomeEmailIfNew } from "@/lib/email/welcome-email";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// Keeps the visitor's language: this address is "/es/…" for Spanish, and a `next` that names a language keeps its own.
const inLanguage = (path: string, locale: Locale) => localizeHref(path, pathLocale(path) === defaultLocale ? locale : pathLocale(path));

const TYPES: EmailOtpType[] = ["email", "signup", "magiclink", "invite", "recovery", "email_change"];

/**
 * Where the links in our auth emails land: lovely.diy/auth/confirm?token_hash=…&type=…&next=…
 * The emails link here instead of Supabase's own address, so people only ever see our domain. Checking the
 * token here also works when the email is opened on another device than the one that asked for it.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = pathLocale(url.pathname);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const requestedNext = url.searchParams.get("next") ?? "/";
  const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/";

  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createSupabaseAuthServerClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      // A new account (confirmed signup, magic link or invite) gets its welcome email after the redirect.
      if (type !== "recovery" && type !== "email_change") {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const source = await readSourceCookie();
          after(() => sendWelcomeEmailIfNew(user).catch((emailError) => console.error("Welcome email failed", emailError)));
          after(() => saveAcquisition(user, source));
        }
      }
      return NextResponse.redirect(new URL(inLanguage(next, locale), url.origin));
    }
  }

  // Used, expired or broken: a password reset can simply be asked for again.
  return NextResponse.redirect(new URL(localizeHref(type === "recovery" ? "/forgot-password?error=link" : "/login?error=link", locale), url.origin));
}
