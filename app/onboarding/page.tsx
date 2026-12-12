import { getSessionUser } from "@/lib/auth/session";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { hasActiveSubscription } from "@/lib/payments/repository";

import { getFamilyOnboarding, getOnboardingStep } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { OnboardingFlow } from "./onboarding-flow";

export const dynamic = "force-dynamic";
export const metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  if (!isSupabaseConfigured()) redirect("/");
  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (!user) redirect("/login");

  // Everything the page needs is asked for at once.
  const [family, savedStep, subscribed, headerStore] = await Promise.all([
    getFamilyOnboarding(supabase, user.id).catch(() => ({ parentName: "", role: null, completed: false, kids: [] })),
    getOnboardingStep(supabase, user.id),
    hasActiveSubscription(supabase, user.id).catch(() => false),
    headers(),
  ]);
  // Setup is done once. Anyone who has finished it and lands here again (a reload, the back button, an old link)
  // goes to the home page. Children are managed on their own pages (/kids).
  if (family.completed) redirect("/");
  // Subscribers never see the plan offer. Razorpay (rupee) pricing applies in India, matching the subscription page.
  const country = headerStore.get("x-vercel-ip-country");
  return <OnboardingFlow initialFamily={family} savedStep={savedStep} showPlans={!subscribed} inIndia={!country || country === "IN"} userId={user.id} />;
}
