// Customer notifications: plan reminders and news the team sends with emails from the admin dashboard.

import { toast } from "@/components/ui/toast";
import { disablePush, enablePush, pushEnabled, pushSupported } from "@/lib/push/client";

const ROUTE = "/api/push/me";
const ASKED_KEY = "lovely:notifications-offered";

export const customerPushSupported = pushSupported;
export const customerPushEnabled = pushEnabled;
export const enableCustomerPush = () => enablePush(ROUTE);
export const disableCustomerPush = () => disablePush(ROUTE);

function tellResult(result: "on" | "denied" | "failed") {
  if (result === "on") toast.add({ title: "Notifications are on" });
  else if (result === "denied") toast.add({ title: "Notifications are blocked", data: { note: "Allow them for this site in your browser settings, then try again." } });
  else toast.add({ title: "Couldn’t turn on notifications. Try again" });
}

/** Turns notifications on from a tap and says how it went. */
export async function turnOnNotifications() {
  const result = await enableCustomerPush();
  tellResult(result);
  return result;
}

/**
 * Offers notifications once ever, a moment after a download starts (when the "Download started" toast has had its
 * turn). Only for signed-in people, on browsers that support it, who haven't been asked and haven't answered.
 */
export function offerNotificationsOnce(signedIn: boolean) {
  if (!signedIn || !pushSupported() || Notification.permission !== "default") return;
  try {
    if (localStorage.getItem(ASKED_KEY)) return;
    localStorage.setItem(ASKED_KEY, new Date().toISOString());
  } catch {
    return;
  }
  window.setTimeout(() => {
    toast.add({
      title: "Get a heads-up from Lovely?",
      timeout: 12_000,
      data: { note: "A weekend craft for your kids on Fridays, and plan reminders.", action: { label: "Turn on", onClick: () => void turnOnNotifications() } },
    });
  }, 4_000);
}
