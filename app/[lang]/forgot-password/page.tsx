"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { AuthButton, AuthShell, AuthTitle, Notice, authField, useAuthErrorText } from "@/components/auth-shell";
import { browserHref } from "@/i18n/config";
import { loadSupabase } from "@/lib/supabase/lazy";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const errorText = useAuthErrorText();
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // From /auth/confirm: the reset link was already used or has expired.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "link") queueMicrotask(() => setMessage(t("resetLinkExpired")));
  }, [t]);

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
      // The callback address is the registered one; only the page it opens afterwards is in the visitor's language.
      redirectTo: `${window.location.origin}/auth/callback?next=${browserHref("/auth/reset-password")}`,
    });
    setLoading(false);
    if (error) {
      setMessage(errorText(error.message));
      return;
    }
    setSent(true);
  };

  return (
    <AuthShell back={{ label: t("backToSignIn"), href: "/login" }}>
      {sent ? (
        <div>
          <AuthTitle sub={t.rich("sentSub", { email: email.trim(), b: (chunks) => <span className="font-semibold text-black">{chunks}</span> })}>{t("checkEmail")}</AuthTitle>
          <div className="mt-4 min-[1033px]:mt-8">
            <Link prefetch={false} href="/login" className="flex h-14 w-full items-center justify-center rounded-2xl bg-black text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(0,0,0,.55)] transition hover:bg-neutral-800 active:scale-[.98]">{t("backToSignIn")}</Link>
            <button type="button" onClick={() => setSent(false)} className="mt-1 h-10 w-full text-left text-sm font-semibold text-black/55 transition hover:text-black/70 min-[1033px]:mt-2 min-[1033px]:h-12">{t("differentEmail")}</button>
          </div>
        </div>
      ) : (
        <div>
          <AuthTitle sub={t("resetSub")}>{t("resetTitle")}</AuthTitle>
          <form onSubmit={submit} className="mt-4 space-y-2.5 min-[1033px]:mt-8 min-[1033px]:space-y-3">
            <label htmlFor="reset-email" className="sr-only">{t("emailAddress")}</label>
            <input ref={emailRef} id="reset-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("emailAddress")} className={authField} />
            <AuthButton type="submit" loading={loading} disabled={!email.trim()} className={email.trim() ? "" : "max-[1032px]:hidden"}>{t("sendResetLink")} <ArrowRight className="h-4 w-4" /></AuthButton>
          </form>
          {message ? <Notice>{message}</Notice> : null}
        </div>
      )}
    </AuthShell>
  );
}
