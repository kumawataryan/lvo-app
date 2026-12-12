import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

/**
 * Marks setup as finished. Called when the person leaves the last onboarding screen (or leaves the flow to pay),
 * not when their details are saved, so a reload or the back button part-way through keeps them in onboarding.
 */
export async function POST() {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Please sign in again." }, { status: 401 });

  const { error } = await supabase
    .from("user_profiles")
    .upsert({ user_id: user.id, onboarding_completed_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) {
    console.error("Unable to finish onboarding", error);
    return Response.json({ error: "We couldn’t finish setting up. Please try again." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
