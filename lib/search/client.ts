import { SEARCH_ALERTS_ENABLED } from "./config";
import { cleanSearchTerm } from "./term";

const tracked = new Set<string>();

export function pushSupported() {
  return SEARCH_ALERTS_ENABLED && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
}

export async function currentPushSubscription() {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Counts a finished search once per visit. The device is only identified if it opted in to alerts. */
export async function trackSearch(value: string, found: boolean) {
  const term = cleanSearchTerm(value);
  if (!term || tracked.has(term)) return;
  tracked.add(term);
  const subscription = await currentPushSubscription().catch(() => null);
  await fetch("/api/search/log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ term, found, endpoint: subscription?.endpoint }),
    keepalive: true,
  }).catch(() => undefined);
}

function keyBytes(base64url: string) {
  const text = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (character) => character.charCodeAt(0));
}

/** Must be called from a tap: browsers only show the permission prompt then. */
export async function enablePush(term?: string): Promise<"on" | "denied" | "failed"> {
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return permission === "denied" ? "denied" : "failed";
    await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    const registration = await navigator.serviceWorker.ready;
    const subscription = (await registration.pushManager.getSubscription()) ?? (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
    }));
    const response = await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: subscription.toJSON(), term }),
    });
    if (response.ok) return "on";
    await subscription.unsubscribe();
    return "failed";
  } catch {
    return "failed";
  }
}

/** Stops alerts and deletes this device's saved searches. */
export async function disablePush() {
  const subscription = await currentPushSubscription();
  if (!subscription) return true;
  const response = await fetch("/api/push", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  }).catch(() => null);
  if (!response?.ok) return false;
  await subscription.unsubscribe();
  return true;
}
