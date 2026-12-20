// What a signed-out visitor was doing on a craft's page when they were asked to sign in. Signing in leaves the page
// (to Google, or to the sign-in form), so it is kept in this tab and picked up when the craft's page opens again.

const KEY = "lovely:after-sign-in";
/** Long enough to sign in or confirm an email; after that a download starting by itself would be a surprise. */
const FRESH_MS = 15 * 60 * 1000;

export type AfterSignIn = "download" | "print";

export function rememberAfterSignIn(slug: string, action: AfterSignIn) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ slug, action, at: Date.now() })); } catch { /* storage unavailable: they tap the button again */ }
}

export function forgetAfterSignIn() {
  try { sessionStorage.removeItem(KEY); } catch { /* nothing kept */ }
}

/** What to carry on with on this craft's page, once. Null when nothing was asked for here, or it was too long ago. */
export function takeAfterSignIn(slug: string): AfterSignIn | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { slug?: unknown; action?: unknown; at?: unknown } | null;
    if (!saved || saved.slug !== slug) return null;
    sessionStorage.removeItem(KEY);
    if (typeof saved.at !== "number" || Date.now() - saved.at > FRESH_MS) return null;
    return saved.action === "download" || saved.action === "print" ? saved.action : null;
  } catch {
    return null;
  }
}
