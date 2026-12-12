import "server-only";

import { sendNotification, WebPushError } from "web-push";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export type AdminPushMessage = { title: string; body: string; url: string };

function vapidDetails() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  const subject = process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_SITE_URL : "https://www.lovely.diy";
  return { subject, publicKey, privateKey };
}

async function adminUserIds() {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error(`Unable to list users: ${error.message}`);
  return data.users.filter((user) => user.app_metadata?.role === "admin").map((user) => user.id);
}

/**
 * Sends a push to every device where an admin turned on notifications (on the Instagram subscribers page).
 * Never throws: a failed notification must not break a payment webhook or a user's request.
 */
export async function notifyAdmins(message: AdminPushMessage) {
  try {
    const vapid = vapidDetails();
    if (!vapid) return 0;
    const adminIds = await adminUserIds();
    if (!adminIds.length) return 0;

    const supabase = createSupabaseServiceRoleClient();
    const { data: devices, error } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", adminIds);
    if (error) throw new Error(`Unable to load admin devices: ${error.message}`);

    let sent = 0;
    await Promise.all((devices ?? []).map(async (device) => {
      try {
        await sendNotification(
          { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
          JSON.stringify(message),
          { vapidDetails: vapid, TTL: 86_400, urgency: "high", timeout: 8_000 },
        );
        sent += 1;
      } catch (sendError) {
        const status = sendError instanceof WebPushError ? sendError.statusCode : 0;
        // The browser dropped this subscription (notifications blocked or app removed).
        if (status === 404 || status === 410) await supabase.from("push_subscriptions").delete().eq("id", device.id);
        else console.error("Admin push failed", sendError);
      }
    }));
    return sent;
  } catch (error) {
    console.error("Unable to notify admins", error);
    return 0;
  }
}
