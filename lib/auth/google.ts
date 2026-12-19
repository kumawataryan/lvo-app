"use client";

import { browserHref, browserLocale, pathLocale, type Locale } from "@/i18n/config";
import { translator } from "@/i18n/outside-react";
import { loadSupabase } from "@/lib/supabase/lazy";

/**
 * Google sign-in that returns to lovely.diy instead of the Supabase project's address, so Google's screen says
 * "continue to lovely.diy" rather than "continue to <project>.supabase.co".
 *
 * Google sends an ID token back to /auth/google, which hands it to Supabase with signInWithIdToken. A random nonce
 * (sent to Google hashed, to Supabase raw) ties the token to this attempt, and a random state ties the reply to this
 * tab, so a token made for another site or another attempt is refused.
 *
 * Without NEXT_PUBLIC_GOOGLE_CLIENT_ID it falls back to Supabase's own Google flow, so sign-in keeps working.
 *
 * The addresses Google and Supabase send people back to are registered with them, so they never carry a language.
 * The language travels in `next` instead: the page to open afterwards is remembered in the visitor's language.
 */
const PENDING_KEY = "lovely:google-signin";
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

type Pending = { state: string; nonce: string; next: string };

function hex(bytes: ArrayBuffer | Uint8Array) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomHex(size = 32) {
  return hex(crypto.getRandomValues(new Uint8Array(size)));
}

function safeNext(value: string | null | undefined) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

/** Sends the browser to Google. Resolves only when it could not, with a message to show. */
export async function startGoogleSignIn(next: string): Promise<string> {
  const target = browserHref(safeNext(next));
  const t = translator("auth");

  if (!CLIENT_ID) {
    const supabase = await loadSupabase();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      // "select_account" makes Google always show its "Choose an account" page, so returning people can switch.
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}`, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
    });
    if (error || !data.url) return error?.message ?? t("googleUnreachable");
    window.location.assign(data.url);
    return new Promise(() => {});
  }

  const pending: Pending = { state: randomHex(16), nonce: randomHex(32), next: target };
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    return t("storageBlocked");
  }
  const hashedNonce = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pending.nonce)));

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: `${window.location.origin}/auth/google`,
    response_type: "id_token",
    scope: "openid email profile",
    nonce: hashedNonce,
    state: pending.state,
    prompt: "select_account",
  }).toString();
  window.location.assign(url.toString());
  return new Promise(() => {});
}

/**
 * The language the sign-in was started in, read on /auth/google before it is finished. Google returns to an address
 * without a language, so this is how a failed attempt still goes back to the sign-in page in the right one.
 */
export function googleSignInLocale(): Locale {
  try {
    const pending: Pending | null = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null");
    if (pending?.next) return pathLocale(pending.next);
  } catch {}
  return browserLocale();
}

/**
 * Finishes the sign-in on /auth/google: checks Google's reply against this tab's attempt and signs in to Supabase.
 * Returns where to go next, or null when it failed.
 */
export async function finishGoogleSignIn(fragment: string): Promise<{ next: string } | null> {
  const reply = new URLSearchParams(fragment.replace(/^#/, ""));
  let pending: Pending | null = null;
  try {
    pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null");
    sessionStorage.removeItem(PENDING_KEY);
  } catch {}

  const token = reply.get("id_token");
  if (!pending || !token || reply.get("error") || reply.get("state") !== pending.state) return null;

  const supabase = await loadSupabase();
  const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token, nonce: pending.nonce });
  if (error) {
    console.error("Google sign-in failed", error);
    return null;
  }
  return { next: safeNext(pending.next) };
}
