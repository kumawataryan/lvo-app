import { apiTranslator } from "@/i18n/api";
import { ONBOARDING_STEPS, toUserRole, type OnboardingStep } from "@/lib/onboarding/steps";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

/**
 * Saves one onboarding step to the account as soon as the person reaches it (and their role, when they chose one),
 * so they continue from there after a reload, or in another browser or on another device.
 */
export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: t("signInAgain") }, { status: 401 });

  const body = await request.json().catch(() => null) as { step?: unknown; role?: unknown } | null;
  const step = ONBOARDING_STEPS.includes(body?.step as OnboardingStep) ? (body!.step as OnboardingStep) : null;
  if (!step) return Response.json({ error: t("invalidRequest") }, { status: 400 });
  const role = toUserRole(body?.role);

  // The role is saved on its own first: it must not be lost if the step cannot be written.
  if (role) {
    const { error } = await supabase.from("user_profiles").upsert({ user_id: user.id, role }, { onConflict: "user_id" });
    if (error) console.error("Unable to save the role", error);
  }
  const { error } = await supabase.from("user_profiles").upsert({ user_id: user.id, onboarding_step: step }, { onConflict: "user_id" });
  if (error) {
    console.error("Unable to save the onboarding step", error);
    return Response.json({ ok: false });
  }
  return Response.json({ ok: true });
}
