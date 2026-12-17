import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

/**
 * The on/off switches the team sets on the admin's Automatic emails page. Every built-in automatic email asks here
 * before sending. A missing switch (or a missing table, before the migration runs) means on, as it always was.
 */
export async function loadEmailSwitches() {
  const { data, error } = await createSupabaseServiceRoleClient().from("email_automation_settings").select("key, enabled");
  const off = new Set(error ? [] : (data ?? []).filter((row) => row.enabled === false).map((row) => row.key as string));
  return { isOn: (key: string) => !off.has(key), ready: !error };
}

export async function isEmailOn(key: string) {
  return (await loadEmailSwitches()).isOn(key);
}
