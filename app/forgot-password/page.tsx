"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import { AuthButton, AuthShell, AuthTitle, Notice, authField } from "@/components/auth-shell";
import { loadSupabase } from "@/lib/supabase/lazy";

export default function ForgotPasswordPage() {
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // From /auth/confirm: the reset link was already used or has expired.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "link") queueMicrotask(() => setMessage("That reset link has expired or was already used. Enter your email to get a new one."));
  }, []);

  // Focus the field on computers only; on phones the keyboard would cover the page.
  useEffect(() => {
    if (!sent && window.matchMedia("(hover: hover)").matches) emailRef.current?.focus();
  }, [sent]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || loading) return;

    setLoading(true);
    setMessage(null);
    const supabase = await loadSupabase();
    const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
    });
    setLoading(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setSent(true);
  };

  return (
    <AuthShell back={{ label: "Back to sign in", href: "/login" }}>
      {sent ? (
        <div>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 min-[1033px]:h-16 min-[1033px]:w-16"><CheckCircle2 className="h-6 w-6 min-[1033px]:h-8 min-[1033px]:w-8" /></span>
          <div className="mt-4 min-[1033px]:mt-6"><AuthTitle sub={<>We sent a link to <span className="font-semibold text-black">{email.trim()}</span>.</>}>Check your email</AuthTitle></div>
          <div className="mt-4 min-[1033px]:mt-8">
            <Link prefetch={false} href="/login" className="flex h-14 w-full items-center justify-center rounded-2xl bg-black text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(0,0,0,.55)] transition hover:bg-neutral-800 active:scale-[.98]">Back to sign in</Link>
            <button type="button" onClick={() => setSent(false)} className="mt-1 h-10 w-full text-left text-sm font-semibold text-black/55 transition hover:text-black/70 min-[1033px]:mt-2 min-[1033px]:h-12">Use a different email</button>
          </div>
        </div>
      ) : (
        <div>
          <AuthTitle sub="We’ll email you a link to set a new one.">Reset your password</AuthTitle>
          <form onSubmit={submit} className="mt-4 space-y-2.5 min-[1033px]:mt-8 min-[1033px]:space-y-3">
            <label htmlFor="reset-email" className="sr-only">Email address</label>
            <input ref={emailRef} id="reset-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" className={authField} />
            <AuthButton type="submit" loading={loading} disabled={!email.trim()} className={email.trim() ? "" : "max-[1032px]:hidden"}>Send reset link <ArrowRight className="h-4 w-4" /></AuthButton>
          </form>
          {message ? <Notice>{message}</Notice> : null}
        </div>
      )}
    </AuthShell>
  );
}
