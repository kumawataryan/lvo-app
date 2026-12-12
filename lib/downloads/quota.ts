import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { FREE_DAILY_DOWNLOADS, type DownloadQuota } from "@/lib/downloads/quota-shared";

// The day changes at midnight in India, where most families using Lovely live.
const DAY_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function today() {
  const day = new Date(Date.now() + DAY_OFFSET_MS).toISOString().slice(0, 10);
  const resetsAt = new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS - DAY_OFFSET_MS).toISOString();
  return { day, resetsAt };
}

const quotaOf = (used: number, resetsAt: string): DownloadQuota => ({ limit: FREE_DAILY_DOWNLOADS, used, left: Math.max(0, FREE_DAILY_DOWNLOADS - used), resetsAt });

/** A full day's quota, for visitors who have not signed in yet. */
export const freshQuota = () => quotaOf(0, today().resetsAt);

/** What a free account has left today. Null when it could not be read. */
export async function getDownloadQuota(userId: string): Promise<DownloadQuota | null> {
  const { day, resetsAt } = today();
  const { count, error } = await createSupabaseServiceRoleClient()
    .from("free_daily_downloads")
    .select("template_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("day", day);
  if (error) {
    console.error("Unable to read the download quota", error);
    return null;
  }
  return quotaOf(count ?? 0, resetsAt);
}

/**
 * Uses one of today's free downloads for this template (a repeat of the same template today is not counted again).
 * `allowed` is false once the day's limit is reached. Null when the limit could not be checked.
 */
export async function spendFreeDownload(userId: string, templateId: string): Promise<{ allowed: boolean; quota: DownloadQuota } | null> {
  const { day, resetsAt } = today();
  const { data, error } = await createSupabaseServiceRoleClient().rpc("use_free_download", { p_user_id: userId, p_template_id: templateId, p_day: day, p_limit: FREE_DAILY_DOWNLOADS });
  if (error || typeof data !== "number") {
    console.error("Unable to count a free download", error);
    return null;
  }
  return data < 0 ? { allowed: false, quota: quotaOf(FREE_DAILY_DOWNLOADS, resetsAt) } : { allowed: true, quota: quotaOf(data, resetsAt) };
}
