"use client";

import { useEffect } from "react";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { localizeHref } from "@/i18n/config";
import { finishGoogleSignIn, googleSignInLocale } from "@/lib/auth/google";

// React runs effects twice in development; the reply can only be used once.
let started = false;

/** Google sends people back here with an ID token in the address; this signs them in and moves on. */
export default function GoogleSignInReturn() {
  const t = useTranslations("auth");
  useEffect(() => {
    if (started) return;
    started = true;
    const fragment = window.location.hash;
    // Read before finishing, which forgets the attempt.
    const locale = googleSignInLocale();
    // The token shouldn't stay in the address bar or the browser history.
    window.history.replaceState(null, "", window.location.pathname);
    void finishGoogleSignIn(fragment).then((result) => {
      window.location.replace(result ? `/auth/google/complete?next=${encodeURIComponent(result.next)}` : localizeHref("/login?error=oauth", locale));
    });
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center gap-3 text-sm font-semibold text-black/60">
      <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
      {t("signingIn")}
    </main>
  );
}
