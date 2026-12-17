import "server-only";

import { sendNotification, WebPushError } from "web-push";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export type PushMessage = { title: string; body: string; url: string };
type Device = { id: string; endpoint: string; p256dh: string; auth: string };

function vapidDetails() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  const subject = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_SITE_URL : "https://www.lovely.diy";
  return { subject, publicKey, privateKey };
}

/** Sends one notification to each device. Devices the browser has dropped are removed. Returns how many got it. */
export async function sendToDevices(devices: Device[], message: PushMessage, { urgent = false } = {}) {
  const vapid = vapidDetails();
  if (!vapid || !devices.length) return 0;
  const supabase = createSupabaseServiceRoleClient();
  let sent = 0;
  await Promise.all(devices.map(async (device) => {
    try {
      await sendNotification(
        { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
        JSON.stringify(message),
        { vapidDetails: vapid, TTL: 86_400, urgency: urgent ? "high" : "normal", timeout: 8_000 },
      );
      sent += 1;
    } catch (sendError) {
      const status = sendError instanceof WebPushError ? sendError.statusCode : 0;
      // Notifications blocked or the app removed: this subscription will never work again.
      if (status === 404 || status === 410) await supabase.from("push_subscriptions").delete().eq("id", device.id);
      else console.error("Push failed", sendError);
    }
  }));
  return sent;
}

/** The signed-in people (of those given) with notifications on, and their devices. */
export async function devicesFor(userIds: string[]) {
  const devices = new Map<string, Device[]>();
  for (let index = 0; index < userIds.length; index += 500) {
    const { data, error } = await createSupabaseServiceRoleClient()
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, user_id")
      .in("user_id", userIds.slice(index, index + 500));
    if (error) throw new Error(`Unable to load devices: ${error.message}`);
    for (const row of data ?? []) devices.set(row.user_id, [...(devices.get(row.user_id) ?? []), row]);
  }
  return devices;
}

/** Everyone who has notifications on, by user id. */
export async function usersWithPush() {
  const { data } = await createSupabaseServiceRoleClient().from("push_subscriptions").select("user_id").not("user_id", "is", null).limit(50000);
  return new Set((data ?? []).map((row) => row.user_id as string));
}
