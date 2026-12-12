"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { AuthButton, AuthShell, AuthTitle, Notice, authField } from "@/components/auth-shell";
import { loadSupabase } from "@/lib/supabase/lazy";

export default function ResetPasswordPage() {
  const router = useRouter();
  const passwordRef = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [expired, setExpired] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    loadSupabase().then((supabase) => supabase.auth.getUser()).then(({ data }) => {
      if (!data.user) setExpired(true);
      setReady(true);
    });
  }, []);

  // Focus the field on computers once the link has been checked. On phones the keyboard would cover the page.
  useEffect(() => {
    if (ready && !expired && window.matchMedia("(hover: hover)").matches) passwordRef.current?.focus();
  }, [ready, expired]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 6 || password !== confirmPassword || loading) return;

    setLoading(true);
    setMessage(null);
    const supabase = await loadSupabase();
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setMessage(error.message);
      return;
    }
    router.replace("/");
    router.refresh();
  };

  const matches = confirmPassword.length > 0 && password === confirmPassword;

  return (
    <AuthShell back={{ label: "Back to sign in", href: "/login" }}>
      {expired ? (
        <div>
          <AuthTitle sub="Request a new one to reset your password.">Link expired</AuthTitle>
          <Link href="/forgot-password" className="mt-4 flex h-14 w-full items-center justify-center rounded-2xl bg-black min-[1033px]:mt-8 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(0,0,0,.55)] transition hover:bg-neutral-800 active:scale-[.98]">Request a new link</Link>
        </div>
      ) : (
        <div>
          <AuthTitle>Set a new password</AuthTitle>

          <form onSubmit={submit} className="mt-4 space-y-2.5 min-[1033px]:mt-8 min-[1033px]:space-y-3">
            <label htmlFor="new-password" className="sr-only">New password</label>
            <div className="relative">
              <input ref={passwordRef} id="new-password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={6} disabled={!ready} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="New password" className={`${authField} pr-12`} />
              <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} tabIndex={-1} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-black/55 transition hover:text-black/70">
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>

            <label htmlFor="confirm-password" className="sr-only">Confirm new password</label>
            <div className="relative">
              <input id="confirm-password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={6} disabled={!ready} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Confirm new password" aria-invalid={confirmPassword.length > 0 && !matches} className={`${authField} pr-12 aria-invalid:ring-2 aria-invalid:ring-red-300`} />
              {matches ? <Check aria-hidden="true" className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-emerald-600 duration-200 animate-in zoom-in-50" /> : null}
            </div>

            <div className="min-h-5 px-1 text-xs">
              {password.length > 0 && password.length < 6 ? <p className="text-black/55">Use at least 6 characters.</p> : null}
              {confirmPassword.length > 0 && !matches ? <p className="text-red-600">Passwords don’t match.</p> : null}
            </div>

            <AuthButton type="submit" loading={loading} disabled={!ready || password.length < 6 || !matches} className={password ? "" : "max-[1032px]:hidden"}>Update password</AuthButton>
          </form>

          {message ? <Notice>{message}</Notice> : null}
        </div>
      )}
    </AuthShell>
  );
}
