"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, LoaderCircle, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { AuthButton, AuthShell, AuthTitle, Notice, authField } from "@/components/auth-shell";
import { loadSupabase } from "@/lib/supabase/lazy";
import { hasInteracted, subscribeToInteraction } from "@/lib/navigation/interaction";

type LoginMode = "signin" | "signup";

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

function LastUsed() {
  // A small tag on the corner of the compact phone button; a pill inside the big desktop tile.
  return <span className="absolute -top-2 right-3 rounded-full bg-black px-2 py-0.5 text-[10px] font-semibold text-white min-[1033px]:right-6 min-[1033px]:top-6 min-[1033px]:px-3 min-[1033px]:py-1.5 min-[1033px]:text-xs">Last used</span>;
}

/** Plain-language versions of the messages people actually hit. */
function friendlyError(message: string, mode: LoginMode) {
  const text = message.toLowerCase();
  if (text.includes("invalid login credentials")) return "Wrong email or password.";
  if (text.includes("already registered") || text.includes("already been registered")) return "You already have an account. Sign in instead.";
  if (text.includes("email not confirmed")) return "Confirm your email first. Check your inbox.";
  if (text.includes("rate limit") || text.includes("too many")) return "Too many tries. Try again in a minute.";
  if (mode === "signup" && text.includes("password")) return "Use at least 6 characters.";
  return message;
}

export function LoginForm({ notice = null, startWithSignUp = false }: { /** People invited by a friend have no account yet. */ startWithSignUp?: boolean; /** Shown above the form when the page opens, e.g. why they were signed out. */ notice?: string | null }) {
  const router = useRouter();
  const lastMethod = useSyncExternalStore(subscribeLastMethod, readLastMethod, () => null);
  // Everyone starts on the choice of Google or email; the email form opens only when they pick it.
  const [withEmail, setEmailStep] = useState(false);
  const [email, setEmail] = useState("");
  const [mode, setMode] = useState<LoginMode>(startWithSignUp ? "signup" : "signin");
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
    if (new URLSearchParams(window.location.search).get("error") === "oauth") queueMicrotask(() => setMessage("Google sign-in failed. Try again."));
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const switchMode = (next: LoginMode) => {
    if (next === mode) return;
    setMode(next); setMessage(null); setShowPassword(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password || loading) return;

    setLoading(true);
    setMessage(null);
    const supabase = await loadSupabase();
    const next = getNextPath();

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      setLoading(false);
      if (error) {
        setMessage(friendlyError(error.message, mode));
        return;
      }
      rememberMethod("email");
      router.replace(next);
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    // Signing up with an email that already has an account. Supabase reports it either as an error or, so strangers
    // can't probe for accounts, as a user with no identities and no email sent. Either way, don't leave them waiting
    // for an email that will never come: sign them in if the password is right, otherwise switch to sign in.
    const exists = error ? /already (been )?registered/i.test(error.message) : Boolean(data.user && data.user.identities?.length === 0);
    if (exists) {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      setLoading(false);
      if (!signInError) {
        rememberMethod("email");
        router.replace(next);
        router.refresh();
        return;
      }
      setMode("signin");
      setPassword("");
      setShowPassword(false);
      setMessage("You already have an account. Enter your password to sign in, or use Google.");
      setMessageTone("info");
      document.getElementById("login-password")?.focus();
      return;
    }
    setLoading(false);
    if (error) {
      setMessage(friendlyError(error.message, mode));
      return;
    }
    rememberMethod("email");
    if (data.session) {
      router.replace(next);
      router.refresh();
      return;
    }
    setConfirmEmail(normalizedEmail);
    setPassword("");
  };

  const signInWithGoogle = async () => {
    if (googleLoading) return;
    setGoogleLoading(true);
    setMessage(null);
    const supabase = await loadSupabase();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      // "select_account" makes Google always show its "Choose an account" page. Without it, Google signs a returning
      // person straight back into the account they used last, with no chance to pick another one.
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(getNextPath())}`, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
    });
    if (error || !data.url) {
      setGoogleLoading(false);
      setMessage(error ? friendlyError(error.message, mode) : "Couldn’t reach Google. Try again.");
      return;
    }
    rememberMethod("google");
    window.location.assign(data.url);
  };

  // Back from the email form to the choice of Google or email.
  const showOptions = () => { setEmailStep(false); setMessage(null); setShowPassword(false); };

  return (
    <AuthShell footer={<p className="text-xs leading-5 text-black/55">By continuing, you agree to our <Link prefetch={false} href="/terms-and-conditions" className="underline underline-offset-2">Terms</Link> and <Link prefetch={false} href="/privacy-policy" className="underline underline-offset-2">Privacy Policy</Link>.</p>} back={withEmail && !confirmEmail ? { label: "Back to sign-in options", phoneOnly: true, onClick: showOptions } : undefined}>
      {confirmEmail ? (
        <div>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 min-[1033px]:h-16 min-[1033px]:w-16"><CheckCircle2 className="h-6 w-6 min-[1033px]:h-8 min-[1033px]:w-8" /></span>
          <div className="mt-4 min-[1033px]:mt-6"><AuthTitle sub={<>We sent a link to <span className="font-semibold text-black">{confirmEmail}</span>.</>}>Check your email</AuthTitle></div>
          <div className="mt-4 min-[1033px]:mt-8">
            <AuthButton type="button" onClick={() => { setConfirmEmail(null); setMode("signin"); }}>Go to sign in</AuthButton>
            <button type="button" onClick={() => { setConfirmEmail(null); setEmail(""); }} className="mt-1 h-10 w-full text-left text-sm font-semibold text-black/55 transition hover:text-black/70 min-[1033px]:mt-3 min-[1033px]:h-12 min-[1033px]:text-base">Use a different email</button>
          </div>
        </div>
      ) : (
        <div>
          {/* The email form needs no subtext, and on the phone card no heading either: the fields say what to do. */}
          <div className={withEmail ? "max-[1032px]:sr-only" : undefined}><AuthTitle sub={mode === "signin" ? "Your crafts are right where you left them." : "Printable crafts with videos, for home and class."}>{mode === "signin" ? "Welcome back" : "Join Lovely"}</AuthTitle></div>

          {withEmail ? null : (
            <div className="mt-4 grid grid-cols-2 gap-3 min-[1033px]:mt-8">
              <button type="button" disabled={loading || googleLoading} onClick={signInWithGoogle} className="group relative flex h-16 flex-col items-start justify-center rounded-[20px] bg-[#f2f2f2] pl-[54px] pr-4 text-left transition hover:bg-[#ebebeb] active:scale-[.97] disabled:opacity-50 min-[1033px]:h-60 min-[1033px]:justify-end min-[1033px]:rounded-[28px] min-[1033px]:p-7 min-[1033px]:hover:-translate-y-1 min-[1033px]:hover:shadow-xl">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 min-[1033px]:left-7 min-[1033px]:top-7 min-[1033px]:translate-y-0">{googleLoading ? <LoaderCircle className="h-6 w-6 min-[1033px]:h-10 min-[1033px]:w-10 animate-spin" /> : <GoogleIcon />}</span>
                {lastMethod === "google" && !googleLoading ? <LastUsed /> : null}
                <span className="text-[17px] font-bold min-[1033px]:text-2xl">Google</span>
                <span className="mt-1 hidden text-base text-black/60 min-[1033px]:block">{googleLoading ? "Opening…" : mode === "signin" ? "Sign in with your Google account" : "Join with your Google account"}</span>
              </button>
              <button type="button" disabled={googleLoading} onClick={() => { setEmailStep(true); setMessage(null); }} className="group relative flex h-16 flex-col items-start justify-center rounded-[20px] bg-[#f2f2f2] pl-[54px] pr-4 text-left transition hover:bg-[#ebebeb] active:scale-[.97] disabled:opacity-50 min-[1033px]:h-60 min-[1033px]:justify-end min-[1033px]:rounded-[28px] min-[1033px]:p-7 min-[1033px]:hover:-translate-y-1 min-[1033px]:hover:shadow-xl">
                <Mail className="absolute left-4 top-1/2 h-6 w-6 min-[1033px]:h-10 min-[1033px]:w-10 -translate-y-1/2 min-[1033px]:left-7 min-[1033px]:top-7 min-[1033px]:translate-y-0" />
                {lastMethod === "email" ? <LastUsed /> : null}
                <span className="text-[17px] font-bold min-[1033px]:text-2xl">Email</span>
                <span className="mt-1 hidden text-base text-black/60 min-[1033px]:block">{mode === "signin" ? "Sign in with a password" : "Join with a password"}</span>
              </button>
            </div>
          )}

          {withEmail ? <form onSubmit={submit} className="space-y-2.5 min-[1033px]:mt-8 min-[1033px]:space-y-3">
            <label htmlFor="login-email" className="sr-only">Email address</label>
            <input autoFocus={!email} id="login-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email address" className={authField} />

            <div>
              <label htmlFor="login-password" className="sr-only">Password</label>
              <div className="relative">
                <input autoFocus={Boolean(email)} id="login-password" type={showPassword ? "text" : "password"} autoComplete={mode === "signin" ? "current-password" : "new-password"} required minLength={mode === "signup" ? 6 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "signup" ? "Password (6+ characters)" : "Password"} className={`${authField} pr-12`} />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} tabIndex={-1} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-black/55 transition hover:text-black/70">
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {mode === "signin"
                ? <div className="mt-3"><Link href="/forgot-password" className="text-xs font-semibold text-black/60 transition hover:text-black">Forgot password?</Link></div>
                : password
                  ? <p aria-live="polite" className={`mt-3 text-xs font-semibold ${password.length >= 6 ? "text-emerald-600" : "text-black/60"}`}>{password.length >= 6 ? "Password looks good" : `${6 - password.length} more character${6 - password.length === 1 ? "" : "s"}`}</p>
                  : null}
            </div>

            <AuthButton type="submit" loading={loading} disabled={!email.trim() || !password || (mode === "signup" && password.length < 6)} className={`mt-2 ${email.trim() && password ? "" : "max-[1032px]:hidden"}`}>{mode === "signin" ? "Sign in" : "Create my account"} <ArrowRight className="h-4 w-4" /></AuthButton>
          </form> : null}

          {message ? <Notice tone={messageTone}>{message}</Notice> : null}

          <p className="mt-4 text-sm text-black/60 min-[1033px]:mt-8">
            {mode === "signin" ? "New here?" : "Have an account?"}{" "}
            <button type="button" onClick={() => switchMode(mode === "signin" ? "signup" : "signin")} className="font-semibold text-black underline underline-offset-4">{mode === "signin" ? "Sign up" : "Sign in"}</button>
          </p>
          {/* Desktop has no back arrow, so the way back to the Google / email choice is a plain link. */}
          {withEmail ? <button type="button" onClick={showOptions} className="mt-3 hidden text-left text-sm text-black/60 underline underline-offset-4 transition hover:text-black min-[1033px]:block">Other sign-in options</button> : null}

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
