"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle, Mail } from "lucide-react";
import { useTranslations } from "next-intl";
import { LanguageLinks } from "@/components/language-switcher";
import { browserHref } from "@/i18n/config";
import { Link } from "@/i18n/navigation";
import { useRouter } from "@/i18n/navigation";

import { AuthButton, AuthShell, AuthTitle, MIN_PASSWORD, Notice, authField, useAuthErrorText } from "@/components/auth-shell";
import { GoogleGlyph } from "@/components/google-glyph";
import { track } from "@/lib/analytics/client";
import { startGoogleSignIn } from "@/lib/auth/google";
import { loadSupabase } from "@/lib/supabase/lazy";
import { hasInteracted, subscribeToInteraction } from "@/lib/navigation/interaction";

// Where to go after signing in: the `next` query param when it is a local path, otherwise home.
function getNextPath() {
  const value = new URLSearchParams(window.location.search).get("next");
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

type LoginMethod = "google" | "email";
const LAST_METHOD_KEY = "lovely:last-login-method";
const lastMethodListeners = new Set<() => void>();

/**
 * Remembers which way this person signed in last time, on this device only. It is only used to mark that option
 * "Last used": every option is always shown, and no email address is kept. The removeItem clears addresses that
 * earlier versions stored.
 */
function rememberMethod(method: LoginMethod) {
  try { localStorage.setItem(LAST_METHOD_KEY, method); localStorage.removeItem("lovely:last-login-email"); } catch {}
  lastMethodListeners.forEach((listener) => listener());
}
function subscribeLastMethod(listener: () => void) {
  lastMethodListeners.add(listener);
  return () => { lastMethodListeners.delete(listener); };
}
function readLastMethod(): LoginMethod | null {
  try { const value = localStorage.getItem(LAST_METHOD_KEY); return value === "google" || value === "email" ? value : null; } catch { return null; }
}

/** A small tag on the corner of the compact phone button; a pill inside the big desktop tile. */
function LastUsed() {
  const t = useTranslations("auth");
  return <span className="absolute -top-2 right-3 rounded-full bg-black px-2 py-0.5 text-[10px] font-semibold text-white min-[1033px]:right-6 min-[1033px]:top-6 min-[1033px]:px-3 min-[1033px]:py-1.5 min-[1033px]:text-xs">{t("lastUsed")}</span>;
}

const TILE = "group relative flex h-16 flex-col items-start justify-center rounded-[20px] bg-[#f2f2f2] pl-[54px] pr-4 text-left transition hover:bg-[#ebebeb] active:scale-[.97] disabled:opacity-50 min-[1033px]:h-60 min-[1033px]:justify-end min-[1033px]:rounded-[28px] min-[1033px]:p-7 min-[1033px]:hover:-translate-y-1 min-[1033px]:hover:shadow-xl";

/** The sign-in form inside a sheet over another page (a craft's page), instead of on the sign-in page. */
type InSheet = {
  /** Instead of "Continue to Lovely". */
  title?: string;
  /** The page to be on afterwards: the one the sheet is over. */
  next: string;
  /** Just before a sign-in is tried, so the page can note what to carry on with. */
  onStart?: () => void;
  /** Signed in without leaving the page (email and password). */
  onEntered?: () => void;
  /** Whether the email form is showing, which has text boxes. */
  onEmailForm?: (showing: boolean) => void;
};

/**
 * One way in for everyone: Google, or an email and password. Nobody is asked whether they already have an account:
 * an email we know signs in, a new one creates the account.
 *
 * The same form serves the sign-in page and the sheet that asks for an account on a craft's page, so both look and
 * work alike. `body` is the form; `back` is the way from the email form back to the two choices.
 */
function useLogin({ notice = null, sheet }: { /** Shown above the form when it opens, e.g. why they were signed out. */ notice?: string | null; sheet?: InSheet }) {
  const router = useRouter();
  const t = useTranslations("auth");
  const authErrorText = useAuthErrorText();
  /** Plain-language versions of the messages people actually hit. */
  const friendlyError = (text: string) => authErrorText(text, { login: true });
  const lastMethod = useSyncExternalStore(subscribeLastMethod, readLastMethod, () => null);
  // Everyone starts on the choice of Google or email; the email form opens only when they pick it.
  const [withEmail, setWithEmailState] = useState(false);
  const setWithEmail = (showing: boolean) => { setWithEmailState(showing); sheet?.onEmailForm?.(showing); };
  const nextPath = () => sheet?.next ?? getNextPath();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessageText] = useState<string | null>(notice);
  const [messageTone, setMessageTone] = useState<"error" | "info">(notice ? "info" : "error");
  // Messages are errors unless said otherwise; setting or clearing one resets the tone.
  const setMessage = (text: string | null) => { setMessageTone("error"); setMessageText(text); };
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  // The sign-in code is large, so it isn't part of the first load: it is fetched the moment the visitor touches
  // the page, and is ready by the time a button is pressed.
  const interacted = useSyncExternalStore(subscribeToInteraction, hasInteracted, () => false);
  useEffect(() => { if (interacted) void loadSupabase(); }, [interacted]);

  // Coming back from Google with the browser's back button restores this page frozen mid-click; unfreeze it.
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => { if (event.persisted) { setGoogleLoading(false); setLoading(false); } };
    window.addEventListener("pageshow", reset);
    const error = new URLSearchParams(window.location.search).get("error");
    if (error === "oauth") queueMicrotask(() => setMessage(t("googleFailed")));
    // From /auth/confirm: an email link that was already used or has expired.
    if (error === "link") queueMicrotask(() => setMessage(t("linkExpired")));
    return () => window.removeEventListener("pageshow", reset);
  }, [t]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password || loading) return;
    setLoading(true);
    setMessage(null);
    sheet?.onStart?.();
    const supabase = await loadSupabase();
    const next = nextPath();
    // The callback address is the registered one; only the page it opens afterwards is in the visitor's language.
    const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(browserHref(next))}`;
    const enter = () => { rememberMethod("email"); sheet?.onEntered?.(); router.replace(next); router.refresh(); };
    const fail = (text: string) => { setLoading(false); setMessage(text); };
    const checkInbox = () => { rememberMethod("email"); setLoading(false); setConfirmEmail(normalizedEmail); setPassword(""); };

    // An account with this email and password: straight in.
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
    if (!signInError) return enter();
    // The right password, but the email was never confirmed: send the link again.
    if (/not confirmed/i.test(signInError.message)) {
      const { error } = await supabase.auth.resend({ type: "signup", email: normalizedEmail, options: { emailRedirectTo } });
      return error ? fail(friendlyError(error.message)) : checkInbox();
    }
    if (!/invalid login credentials/i.test(signInError.message)) return fail(friendlyError(signInError.message));

    // Supabase gives the same answer for "no such account" and "wrong password", so try creating the account. When the
    // email is already taken nothing is created or changed. That is reported as an error or, so strangers can't probe
    // for accounts, as a user with no identities and no email sent. Either way, the password was wrong.
    const { data, error } = await supabase.auth.signUp({ email: normalizedEmail, password, options: { emailRedirectTo } });
    const exists = error ? /already (been )?registered/i.test(error.message) : Boolean(data.user && data.user.identities?.length === 0);
    if (exists) {
      fail(t("wrongPassword"));
      document.getElementById("login-password")?.focus();
      return;
    }
    if (error) return fail(friendlyError(error.message));
    // The account exists from here on, whether or not the email still has to be confirmed.
    track("sign_up", { method: "email" });
    if (data.session) return enter();
    checkInbox();
  };

  const signInWithGoogle = async () => {
    if (googleLoading) return;
    setGoogleLoading(true);
    setMessage(null);
    rememberMethod("google");
    sheet?.onStart?.();
    // Google returns to lovely.diy (see lib/auth/google.ts); this only resolves when it couldn't be reached.
    const error = await startGoogleSignIn(nextPath());
    setGoogleLoading(false);
    setMessage(friendlyError(error));
  };

  // Back from the email form to the choice of Google or email.
  const showOptions = () => { setWithEmail(false); setMessage(null); setShowPassword(false); };

  const body = (
    <>
      {confirmEmail ? (
        <div>
          <AuthTitle sub={t.rich("confirmSub", { email: confirmEmail, b: (chunks) => <span className="font-semibold text-black">{chunks}</span> })}>{t("checkEmail")}</AuthTitle>
          <div className="mt-4 min-[1033px]:mt-8">
            <AuthButton type="button" onClick={() => setConfirmEmail(null)}>{t("confirmed")}</AuthButton>
            <button type="button" onClick={() => { setConfirmEmail(null); setEmail(""); }} className="mt-1 h-10 w-full text-left text-sm font-semibold text-black/55 transition hover:text-black/70 min-[1033px]:mt-3 min-[1033px]:h-12 min-[1033px]:text-base">{t("differentEmail")}</button>
          </div>
        </div>
      ) : (
        <div>
          <AuthTitle sub={t("loginSub")}>{sheet?.title ?? t("loginTitle")}</AuthTitle>
          {message ? <Notice tone={messageTone}>{message}</Notice> : null}

          {withEmail ? (
            <form onSubmit={submit} className="mt-4 space-y-2.5 min-[1033px]:mt-8 min-[1033px]:space-y-3">
              <label htmlFor="login-email" className="sr-only">{t("emailAddress")}</label>
              <input autoFocus={!email} id="login-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("emailAddress")} className={authField} />
              <label htmlFor="login-password" className="sr-only">{t("password")}</label>
              <div className="relative">
                <input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" required minLength={MIN_PASSWORD} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t("passwordPlaceholder", { min: MIN_PASSWORD })} className={`${authField} pr-12`} />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? t("hidePassword") : t("showPassword")} aria-pressed={showPassword} tabIndex={-1} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-black/55 transition hover:text-black/70">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              <AuthButton type="submit" loading={loading} disabled={!email.trim() || password.length < MIN_PASSWORD}>{t("continue")} <ArrowRight className="h-4 w-4" /></AuthButton>
              <div className="flex items-center justify-between text-sm font-medium text-black/60">
                <Link prefetch={false} href="/forgot-password" className="flex h-11 items-center transition hover:text-black">{t("forgotPassword")}</Link>
                {/* Desktop and the sheet have no back arrow here, so the way back to the tiles is a plain link. */}
                <button type="button" onClick={showOptions} className={`h-11 items-center transition hover:text-black ${sheet ? "flex" : "hidden min-[1033px]:flex"}`}>{t("useGoogleInstead")}</button>
              </div>
            </form>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3 min-[1033px]:mt-8">
              <button type="button" disabled={googleLoading} onClick={signInWithGoogle} className={TILE}>
                <span className="absolute left-4 top-1/2 -translate-y-1/2 min-[1033px]:left-7 min-[1033px]:top-7 min-[1033px]:translate-y-0">{googleLoading ? <LoaderCircle className="h-6 w-6 animate-spin min-[1033px]:h-10 min-[1033px]:w-10" /> : <GoogleGlyph className="h-6 w-6 min-[1033px]:h-10 min-[1033px]:w-10" />}</span>
                {lastMethod === "google" && !googleLoading ? <LastUsed /> : null}
                <span className="text-[17px] font-bold min-[1033px]:text-2xl">Google</span>
                <span className="mt-1 hidden text-base text-black/60 min-[1033px]:block">{googleLoading ? t("opening") : t("continueWithGoogle")}</span>
              </button>
              <button type="button" disabled={googleLoading} onClick={() => { setWithEmail(true); setMessage(null); }} className={TILE}>
                <Mail className="absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 min-[1033px]:left-7 min-[1033px]:top-7 min-[1033px]:h-10 min-[1033px]:w-10 min-[1033px]:translate-y-0" />
                {lastMethod === "email" ? <LastUsed /> : null}
                <span className="text-[17px] font-bold min-[1033px]:text-2xl">{t("email")}</span>
                <span className="mt-1 hidden text-base text-black/60 min-[1033px]:block">{t("continueWithPassword")}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
  return { body, back: withEmail && !confirmEmail ? { label: t("backToOptions"), phoneOnly: true, onClick: showOptions } : undefined };
}

/** "By continuing, you agree to our Terms and Privacy Policy." */
function LoginTerms() {
  const t = useTranslations("auth");
  return <p className="text-xs leading-5 text-black/55">{t.rich("terms", { terms: (chunks) => <Link prefetch={false} href="/terms-and-conditions" className="underline underline-offset-2">{chunks}</Link>, privacy: (chunks) => <Link prefetch={false} href="/privacy-policy" className="underline underline-offset-2">{chunks}</Link> })}</p>;
}

/** The sign-in page. */
export function LoginForm({ notice = null }: { /** Shown above the form when the page opens, e.g. why they were signed out. */ notice?: string | null }) {
  const { body, back } = useLogin({ notice });
  return <AuthShell back={back} footer={<><LoginTerms /><LanguageLinks className="mt-2 text-xs text-black/55" /></>}>{body}</AuthShell>;
}

/** The same form for a sheet over another page: see `InSheet`. */
export function LoginSheetBody(props: InSheet) {
  const { body } = useLogin({ sheet: props });
  return <>{body}<div className="mt-4"><LoginTerms /></div></>;
}

