"use client";

import { useEffect } from "react";
import { LoaderCircle } from "lucide-react";

import { finishGoogleSignIn } from "@/lib/auth/google";

// React runs effects twice in development; the reply can only be used once.
let started = false;

/** Google sends people back here with an ID token in the address; this signs them in and moves on. */
export default function GoogleSignInReturn() {
  useEffect(() => {
    if (started) return;
    started = true;
    const fragment = window.location.hash;
    // The token shouldn't stay in the address bar or the browser history.
    window.history.replaceState(null, "", window.location.pathname);
    void finishGoogleSignIn(fragment).then((result) => {
      window.location.replace(result ? `/auth/google/complete?next=${encodeURIComponent(result.next)}` : "/login?error=oauth");
    });
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center gap-3 text-sm font-semibold text-black/60">
      <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
      Signing you in…
    </main>
  );
}
