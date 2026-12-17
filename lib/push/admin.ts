import "server-only";

import { sendToDevices, type PushMessage } from "@/lib/push/send";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export type AdminPushMessage = PushMessage;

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
    const adminIds = await adminUserIds();
    if (!adminIds.length) return 0;
    const { data: devices, error } = await createSupabaseServiceRoleClient().from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", adminIds);
    if (error) throw new Error(`Unable to load admin devices: ${error.message}`);
    return await sendToDevices(devices ?? [], message, { urgent: true });
  } catch (error) {
    console.error("Unable to notify admins", error);
    return 0;
  }
}
