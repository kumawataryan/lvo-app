import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { FREE_DAILY_DOWNLOADS, PLAN_DAILY_DOWNLOADS, type DownloadQuota, type PlanDay } from "@/lib/downloads/quota-shared";

// The day changes at midnight in India, where most families using Lovely live.
const DAY_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function today() {
  const day = new Date(Date.now() + DAY_OFFSET_MS).toISOString().slice(0, 10);
  const resetsAt = new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS - DAY_OFFSET_MS).toISOString();
  return { day, resetsAt };
}

// Extra downloads used today are counted in `used` too, so it can be higher than the day's limit.
const quotaOf = (used: number, bonus: number, resetsAt: string): DownloadQuota => ({ limit: FREE_DAILY_DOWNLOADS, used, left: Math.max(0, FREE_DAILY_DOWNLOADS - used) + bonus, bonus, resetsAt });

/** A full day's quota, for visitors who have not signed in yet. */
export const freshQuota = () => quotaOf(0, 0, today().resetsAt);

/** What a free account has left today. Null when it could not be read. */
export async function getDownloadQuota(userId: string): Promise<DownloadQuota | null> {
  const { day, resetsAt } = today();
  const supabase = createSupabaseServiceRoleClient();
  const [{ count, error }, { data: extra, error: extraError }] = await Promise.all([
    supabase.from("free_daily_downloads").select("template_id", { count: "exact", head: true }).eq("user_id", userId).eq("day", day),
    supabase.from("bonus_downloads").select("balance").eq("user_id", userId).maybeSingle(),
  ]);
  if (extraError) console.error("Unable to read the extra downloads", extraError);
  if (error) {
    console.error("Unable to read the download quota", error);
    return null;
  }
  return quotaOf(count ?? 0, extra?.balance ?? 0, resetsAt);
}

/**
 * Uses one of today's free downloads for this template, or an extra one once those are gone (a repeat of the same
 * template today is not counted again). `allowed` is false when neither is left. Null when the limit could not be checked.
 */
export async function spendFreeDownload(userId: string, templateId: string): Promise<{ allowed: boolean; quota: DownloadQuota } | null> {
  const { day, resetsAt } = today();
  const { data, error } = await createSupabaseServiceRoleClient().rpc("use_free_or_bonus_download", { p_user_id: userId, p_template_id: templateId, p_day: day, p_limit: FREE_DAILY_DOWNLOADS });
  const result = data as { allowed: boolean; used: number; bonus: number } | null;
  if (error || !result) {
    console.error("Unable to count a free download", error);
    return null;
  }
  return { allowed: result.allowed, quota: quotaOf(result.used, result.bonus, resetsAt) };
}

/**
 * Counts this craft for someone with a plan: up to 10 premium crafts and 10 free ones a day. One they already have is
 * not counted. `allowed` is false when that kind is used up. Null when it could not be checked.
 */
export async function spendPlanDownload(userId: string, templateId: string): Promise<{ allowed: boolean; day: PlanDay } | null> {
  const { resetsAt } = today();
  const since = new Date(Date.parse(resetsAt) - DAY_MS).toISOString();
  const { data, error } = await createSupabaseServiceRoleClient().rpc("use_plan_download", { p_user_id: userId, p_template_id: templateId, p_since: since, p_limit: PLAN_DAILY_DOWNLOADS });
  const result = data as { allowed: boolean; free: boolean; used_free: number; used_premium: number } | null;
  if (error || !result) {
    console.error("Unable to count a plan download", error);
    return null;
  }
  const left = (used: number) => Math.max(0, PLAN_DAILY_DOWNLOADS - used);
  return { allowed: result.allowed, day: { limit: PLAN_DAILY_DOWNLOADS, free: result.free, freeLeft: left(result.used_free), premiumLeft: left(result.used_premium), resetsAt } };
}
