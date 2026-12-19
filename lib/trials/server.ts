import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { sendTrialEmail } from "@/lib/email/trial-emails";

export const TRIAL_DOWNLOAD_THRESHOLD = 50;
export const TRIAL_LENGTH_DAYS = 30;

// Every craft a person has downloaded, one row each (template_downloads). It is their download history (the
// Downloads list), it lets them get a craft again without using a free download, and its size decides who is
// offered a free trial. Failures are logged, not thrown.
export async function recordDownload(userId: string, templateId: string) {
  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase
    .from("template_downloads")
    .upsert({ user_id: userId, template_id: templateId }, { onConflict: "user_id,template_id", ignoreDuplicates: true });
  if (error) console.error("Unable to record download", error);
}

/** Whether this person has downloaded this craft before. False when it could not be read. */
export async function hasDownloaded(userId: string, templateId: string) {
  const { data, error } = await createSupabaseServiceRoleClient().from("template_downloads").select("template_id").eq("user_id", userId).eq("template_id", templateId).maybeSingle();
  if (error) console.error("Unable to read the download history", error);
  return Boolean(data);
}

// A user qualifies once they've downloaded enough free templates and have never paid, claimed a trial or had Instagram access.
export async function isTrialOfferEligible(userId: string) {
  const supabase = createSupabaseServiceRoleClient();
  const [{ count: downloads }, { data: purchase }, { data: trial }, { data: instagram }] = await Promise.all([
    supabase.from("template_downloads").select("template_id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("purchases").select("id").eq("user_id", userId).limit(1).maybeSingle(),
    supabase.from("free_trials").select("user_id").eq("user_id", userId).maybeSingle(),
    // Anyone who has ever had Instagram access already knows the paid library.
    supabase.from("instagram_subscriptions").select("user_id").eq("user_id", userId).not("access_until", "is", null).maybeSingle(),
  ]);
  return (downloads ?? 0) >= TRIAL_DOWNLOAD_THRESHOLD && !purchase && !trial && !instagram;
}

// Starts a 30-day trial. Re-checks eligibility on the server so the client can't claim it directly.
// `error` is a key in messages/*/apiAccount.json, translated by the API route.
export async function claimTrial(userId: string) {
  if (!(await isTrialOfferEligible(userId))) return { ok: false as const, error: "trialUnavailable" as const };

  const supabase = createSupabaseServiceRoleClient();
  const endsAt = new Date(Date.now() + TRIAL_LENGTH_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await supabase.from("free_trials").insert({ user_id: userId, ends_at: endsAt });
  if (error) {
    if (error.code === "23505") return { ok: false as const, error: "trialAlreadyStarted" as const };
    console.error("Unable to start trial", error);
    return { ok: false as const, error: "trialStartFailed" as const };
  }
  // Welcome email. Failures are logged inside sendTrialEmail and never block the trial.
  await sendTrialEmail(userId, endsAt, "trial_started").catch((emailError) => console.error("Trial welcome email failed", emailError));
  return { ok: true as const, endsAt };
}
