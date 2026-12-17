// Events for Google Analytics (through Tag Manager), and where a visitor first came from. Nothing here runs or is
// stored unless the visitor accepted analytics cookies: the same choice that loads Google Analytics.

const CONSENT_KEY = "lovely:analytics-consent";
/** The first visit's source, read on the server when the account is created. */
export const SOURCE_COOKIE = "lv_src";
/** A purchase finished on another site (PayPal), for the next page to report. Set by the server. */
export const PURCHASE_COOKIE = "lv_purchase";
const SOURCE_DAYS = 90;

type Layer = { dataLayer?: unknown[] };

function analyticsAllowed() {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "accepted";
  } catch {
    return false;
  }
}

/** Sends one event to Tag Manager, which passes it to Google Analytics. Does nothing without consent. */
export function track(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined" || !analyticsAllowed()) return;
  const layer = window as unknown as Layer;
  layer.dataLayer = layer.dataLayer ?? [];
  layer.dataLayer.push({ event, ...params });
}

export type PurchaseEvent = { transactionId: string; plan: string; value: number; currency: string };

/** Google Analytics' own "purchase" event, so revenue shows in its reports. */
export function trackPurchase({ transactionId, plan, value, currency }: PurchaseEvent) {
  if (typeof window === "undefined" || !analyticsAllowed()) return;
  const layer = window as unknown as Layer;
  layer.dataLayer = layer.dataLayer ?? [];
  // Clears the previous ecommerce data, as Google asks.
  layer.dataLayer.push({ ecommerce: null });
  layer.dataLayer.push({
    event: "purchase",
    ecommerce: { transaction_id: transactionId, value, currency, items: [{ item_id: plan, item_name: `Lovely ${plan} plan`, price: value, quantity: 1 }] },
  });
}

/** Reports a purchase the server left in a cookie (after PayPal), once, then clears it. */
export function reportPendingPurchase() {
  const match = document.cookie.match(new RegExp(`(?:^|; )${PURCHASE_COOKIE}=([^;]*)`));
  if (!match) return;
  document.cookie = `${PURCHASE_COOKIE}=; path=/; max-age=0; samesite=lax`;
  try {
    trackPurchase(JSON.parse(decodeURIComponent(match[1])) as PurchaseEvent);
  } catch { /* not ours */ }
}

// The page someone first arrived on, noted as soon as the site loads (before they answer the cookie question) but
// only kept, in a cookie, once they accept.
const arrival = typeof window === "undefined" ? null : (() => {
  const url = new URL(window.location.href);
  const params = url.searchParams;
  let referrer = "";
  try {
    const from = document.referrer ? new URL(document.referrer) : null;
    if (from && from.host !== url.host) referrer = from.host;
  } catch { /* no referrer */ }
  const paidGoogle = params.has("gclid") || params.has("gbraid") || params.has("wbraid");
  return {
    s: (params.get("utm_source") ?? (paidGoogle ? "google" : params.has("fbclid") ? "facebook" : "")).slice(0, 100),
    m: (params.get("utm_medium") ?? (paidGoogle ? "cpc" : "")).slice(0, 100),
    c: (params.get("utm_campaign") ?? "").slice(0, 100),
    r: referrer.slice(0, 200),
    l: url.pathname.slice(0, 200),
    t: Date.now(),
  };
})();

/** Keeps where this visitor first came from, unless an earlier visit already did. Call only after consent. */
export function rememberSource() {
  if (!arrival || document.cookie.includes(`${SOURCE_COOKIE}=`)) return;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${SOURCE_COOKIE}=${encodeURIComponent(JSON.stringify(arrival))}; path=/; max-age=${SOURCE_DAYS * 86400}; samesite=lax${secure}`;
}

/** Removes it again, when someone declines analytics cookies. */
export function forgetSource() {
  document.cookie = `${SOURCE_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
