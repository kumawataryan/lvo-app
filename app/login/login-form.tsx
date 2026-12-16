"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { AuthButton, AuthShell, AuthTitle, Notice, authField } from "@/components/auth-shell";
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
  return <span className="absolute -top-2 right-3 rounded-full bg-black px-2 py-0.5 text-[10px] font-semibold text-white min-[1033px]:right-6 min-[1033px]:top-6 min-[1033px]:px-3 min-[1033px]:py-1.5 min-[1033px]:text-xs">Last used</span>;
}

const TILE = "group relative flex h-16 flex-col items-start justify-center rounded-[20px] bg-[#f2f2f2] pl-[54px] pr-4 text-left transition hover:bg-[#ebebeb] active:scale-[.97] disabled:opacity-50 min-[1033px]:h-60 min-[1033px]:justify-end min-[1033px]:rounded-[28px] min-[1033px]:p-7 min-[1033px]:hover:-translate-y-1 min-[1033px]:hover:shadow-xl";

const MIN_PASSWORD = 6;

/** Plain-language versions of the messages people actually hit. */
function friendlyError(message: string) {
  const text = message.toLowerCase();
  if (text.includes("rate limit") || text.includes("too many") || text.includes("only request this")) return "Too many tries. Try again in a minute.";
  if (text.includes("password")) return `Choose a stronger password, with at least ${MIN_PASSWORD} characters.`;
  return message;
}

/**
 * One way in for everyone: Google, or an email and password. Nobody is asked whether they already have an account:
 * an email we know signs in, a new one creates the account.
 */
export function LoginForm({ notice = null }: { /** Shown above the form when the page opens, e.g. why they were signed out. */ notice?: string | null }) {
  const router = useRouter();
  const lastMethod = useSyncExternalStore(subscribeLastMethod, readLastMethod, () => null);
  // Everyone starts on the choice of Google or email; the email form opens only when they pick it.
  const [withEmail, setWithEmail] = useState(false);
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
    if (error === "oauth") queueMicrotask(() => setMessage("Google sign-in failed. Try again."));
    // From /auth/confirm: an email link that was already used or has expired.
    if (error === "link") queueMicrotask(() => setMessage("That link has expired or was already used. Please try again."));
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password || loading) return;
    setLoading(true);
    setMessage(null);
    const supabase = await loadSupabase();
    const next = getNextPath();
    const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const enter = () => { rememberMethod("email"); router.replace(next); router.refresh(); };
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
      fail("You already have an account, but that password isn’t right. Try again, reset it, or use Google.");
      document.getElementById("login-password")?.focus();
      return;
    }
    if (error) return fail(friendlyError(error.message));
    if (data.session) return enter();
    checkInbox();
  };

  const signInWithGoogle = async () => {
    if (googleLoading) return;
    setGoogleLoading(true);
    setMessage(null);
    rememberMethod("google");
    // Google returns to lovely.diy (see lib/auth/google.ts); this only resolves when it couldn't be reached.
    const error = await startGoogleSignIn(getNextPath());
    setGoogleLoading(false);
    setMessage(friendlyError(error));
  };

  // Back from the email form to the choice of Google or email.
  const showOptions = () => { setWithEmail(false); setMessage(null); setShowPassword(false); };

  return (
    <AuthShell back={withEmail && !confirmEmail ? { label: "Back to Google or email", phoneOnly: true, onClick: showOptions } : undefined} footer={<p className="text-xs leading-5 text-black/55">By continuing, you agree to our <Link prefetch={false} href="/terms-and-conditions" className="underline underline-offset-2">Terms</Link> and <Link prefetch={false} href="/privacy-policy" className="underline underline-offset-2">Privacy Policy</Link>.</p>}>
      {confirmEmail ? (
        <div>
          <AuthTitle sub={<>Tap the link we sent to <span className="font-semibold text-black">{confirmEmail}</span> and you’re in.</>}>Check your email</AuthTitle>
          <div className="mt-4 min-[1033px]:mt-8">
            <AuthButton type="button" onClick={() => setConfirmEmail(null)}>I’ve confirmed it</AuthButton>
            <button type="button" onClick={() => { setConfirmEmail(null); setEmail(""); }} className="mt-1 h-10 w-full text-left text-sm font-semibold text-black/55 transition hover:text-black/70 min-[1033px]:mt-3 min-[1033px]:h-12 min-[1033px]:text-base">Use a different email</button>
          </div>
        </div>
      ) : (
        <div>
          <AuthTitle sub="New here? We’ll create your account.">Continue to Lovely</AuthTitle>
          {message ? <Notice tone={messageTone}>{message}</Notice> : null}

          {withEmail ? (
            <form onSubmit={submit} className="mt-4 space-y-2.5 min-[1033px]:mt-8 min-[1033px]:space-y-3">
              <label htmlFor="login-email" className="sr-only">Email address</label>
              <input autoFocus={!email} id="login-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" className={authField} />
              <label htmlFor="login-password" className="sr-only">Password</label>
              <div className="relative">
                <input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" required minLength={MIN_PASSWORD} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={`Password (${MIN_PASSWORD}+ characters)`} className={`${authField} pr-12`} />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} tabIndex={-1} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-black/55 transition hover:text-black/70">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              <AuthButton type="submit" loading={loading} disabled={!email.trim() || password.length < MIN_PASSWORD}>Continue <ArrowRight className="h-4 w-4" /></AuthButton>
              <div className="flex items-center justify-between text-sm font-medium text-black/60">
                <Link prefetch={false} href="/forgot-password" className="flex h-11 items-center transition hover:text-black">Forgot password?</Link>
                {/* Desktop has no back arrow here, so the way back to the tiles is a plain link. */}
                <button type="button" onClick={showOptions} className="hidden h-11 items-center transition hover:text-black min-[1033px]:flex">Use Google instead</button>
              </div>
            </form>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3 min-[1033px]:mt-8">
              <button type="button" disabled={googleLoading} onClick={signInWithGoogle} className={TILE}>
                <span className="absolute left-4 top-1/2 -translate-y-1/2 min-[1033px]:left-7 min-[1033px]:top-7 min-[1033px]:translate-y-0">{googleLoading ? <LoaderCircle className="h-6 w-6 animate-spin min-[1033px]:h-10 min-[1033px]:w-10" /> : <GoogleIcon />}</span>
                {lastMethod === "google" && !googleLoading ? <LastUsed /> : null}
                <span className="text-[17px] font-bold min-[1033px]:text-2xl">Google</span>
                <span className="mt-1 hidden text-base text-black/60 min-[1033px]:block">{googleLoading ? "Opening…" : "Continue with Google"}</span>
              </button>
              <button type="button" disabled={googleLoading} onClick={() => { setWithEmail(true); setMessage(null); }} className={TILE}>
                <Mail className="absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 min-[1033px]:left-7 min-[1033px]:top-7 min-[1033px]:h-10 min-[1033px]:w-10 min-[1033px]:translate-y-0" />
                {lastMethod === "email" ? <LastUsed /> : null}
                <span className="text-[17px] font-bold min-[1033px]:text-2xl">Email</span>
                <span className="mt-1 hidden text-base text-black/60 min-[1033px]:block">Continue with a password</span>
              </button>
            </div>
          )}
        </div>
      )}
    </AuthShell>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 min-[1033px]:h-10 min-[1033px]:w-10">
      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.91h5.38a4.6 4.6 0 0 1-2 3.02v2.54h3.24c1.9-1.75 2.98-4.32 2.98-7.4Z" />
      <path fill="#34A853" d="M12 22c2.7 0 4.98-.9 6.63-2.43l-3.24-2.54c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.62A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.39 13.86A6 6 0 0 1 6.08 12c0-.65.11-1.28.31-1.86V7.52H3.04A10 10 0 0 0 2 12c0 1.61.39 3.13 1.04 4.48l3.35-2.62Z" />
      <path fill="#EA4335" d="M12 6.01c1.47 0 2.78.5 3.81 1.49l2.88-2.88A9.64 9.64 0 0 0 12 2a10 10 0 0 0-8.96 5.52l3.35 2.62C7.18 7.77 9.39 6.01 12 6.01Z" />
    </svg>
  );
}
