import { apiTranslator } from "@/i18n/api";
import { cookies } from "next/headers";

// INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
// import { acceptInvite } from "@/lib/invites/server";
// import { INVITE_BONUS, INVITE_COOKIE, inviteDestination, readInviteVisit } from "@/lib/invites/shared";
import { INVITE_COOKIE, inviteDestination, readInviteVisit } from "@/lib/invites/shared";
// Only the hidden invite reward uses this.
// import { isOnboardingCompleted } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

/**
 * Marks setup as finished. Called when the person leaves the last onboarding screen (or leaves the flow to pay),
 * not when their details are saved, so a reload or the back button part-way through keeps them in onboarding.
 * Someone who came from a friend's link gets their extra downloads here, and `next` leads back to what was shared.
 */
export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: t("signInAgain") }, { status: 401 });

  // Only the hidden invite reward needs this (see below).
  // const already = await isOnboardingCompleted(supabase, user.id).catch(() => true);
  const { error } = await supabase
    .from("user_profiles")
    .upsert({ user_id: user.id, onboarding_completed_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) {
    console.error("Unable to finish onboarding", error);
    return Response.json({ error: t("setupFinishFailed") }, { status: 500 });
  }

  const cookieStore = await cookies();
  const visit = readInviteVisit(cookieStore.get(INVITE_COOKIE)?.value);
  if (!visit) return Response.json({ ok: true });
  // INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
  // No reward is given while invites are hidden; the person still goes back to the page they were shared.
  // // A problem with the invite never keeps anyone from finishing.
  // const accepted = already ? false : await acceptInvite(user.id, visit).catch(() => false);
  cookieStore.delete(INVITE_COOKIE);
  // return Response.json({ ok: true, next: inviteDestination(visit), bonus: accepted ? INVITE_BONUS : 0 });
  return Response.json({ ok: true, next: inviteDestination(visit), bonus: 0 });
}
