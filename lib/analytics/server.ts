import "server-only";

import { cookies } from "next/headers";

import { SOURCE_COOKIE } from "@/lib/analytics/client";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;

/**
 * The first visit's source, read from its cookie. Call it during the request (before `after`): cookies can't be
 * read once the response has gone.
 */
export async function readSourceCookie() {
  const raw = (await cookies()).get(SOURCE_COOKIE)?.value;
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { s?: unknown; m?: unknown; c?: unknown; r?: unknown; l?: unknown; t?: unknown };
    const text = (input: unknown, max: number) => (typeof input === "string" && input.trim() ? input.trim().slice(0, max) : null);
    return {
      utm_source: text(value.s, 100),
      utm_medium: text(value.m, 100),
      utm_campaign: text(value.c, 100),
      referrer_host: text(value.r, 200),
      landing_path: text(value.l, 200),
      first_seen_at: typeof value.t === "number" && Number.isFinite(value.t) ? new Date(value.t).toISOString() : null,
    };
  } catch {
    return null;
  }
}

/**
 * Saves where a brand-new account came from, once. Accounts made without the cookie (no analytics consent) get an
 * empty row, so they count as "Not tracked" rather than vanishing. Never throws.
 */
export async function saveAcquisition(user: { id: string; created_at?: string }, source: Awaited<ReturnType<typeof readSourceCookie>>) {
  try {
    if (!user.created_at || Date.now() - new Date(user.created_at).getTime() > NEW_ACCOUNT_MS) return;
    const { error } = await createSupabaseServiceRoleClient()
      .from("user_acquisition")
      .upsert({ user_id: user.id, ...(source ?? {}) }, { onConflict: "user_id", ignoreDuplicates: true });
    if (error && error.code !== "PGRST205" && error.code !== "42P01") console.error("Unable to save sign-up source", error.message);
  } catch (error) {
    console.error("Unable to save sign-up source", error);
  }
}

export type Milestone = "plans_viewed" | "paywall_seen";

/** Notes the first time someone reaches a step on the way to paying. Repeats are ignored. Never throws. */
export async function recordMilestone(userId: string, milestone: Milestone) {
  try {
    await createSupabaseServiceRoleClient().from("user_milestones").upsert({ user_id: userId, milestone }, { onConflict: "user_id,milestone", ignoreDuplicates: true });
  } catch {
    /* tracking must never break the page */
  }
}
