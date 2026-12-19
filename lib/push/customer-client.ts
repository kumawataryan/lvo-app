// Customer notifications: plan reminders and news the team sends with emails from the admin dashboard.

import { toast } from "@/components/ui/toast";
import { translator } from "@/i18n/outside-react";
import { disablePush, enablePush, pushEnabled, pushSupported } from "@/lib/push/client";

const ROUTE = "/api/push/me";
const ASKED_KEY = "lovely:notifications-offered";

export const customerPushSupported = pushSupported;
export const customerPushEnabled = pushEnabled;
export const enableCustomerPush = () => enablePush(ROUTE);
export const disableCustomerPush = () => disablePush(ROUTE);

function tellResult(result: "on" | "denied" | "failed") {
  const t = translator("notifications");
  if (result === "on") toast.add({ title: t("on") });
  else if (result === "denied") toast.add({ title: t("blocked"), data: { note: t("blockedNote") } });
  else toast.add({ title: t("failed") });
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
    const t = translator("notifications");
    toast.add({
      title: t("offerTitle"),
      timeout: 12_000,
      data: { note: t("offerNote"), action: { label: t("turnOn"), onClick: () => void turnOnNotifications() } },
    });
  }, 4_000);
}
