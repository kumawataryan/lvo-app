import { getSessionUser } from "@/lib/auth/session";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { localHref } from "@/i18n/server";

import { hasActiveSubscription } from "@/lib/payments/repository";

import { getFamilyOnboarding, getOnboardingStep } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { AFTER_SETUP_COOKIE } from "@/lib/onboarding/steps";
import { OnboardingFlow } from "./onboarding-flow";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("onboarding");
  return { title: t("metaTitle") };
}

/** `?then=instagram`: they started from "Subscribe on Instagram", so setup skips the plan offer and ends on those steps. */
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ then?: string }> }) {
  if (!isSupabaseConfigured()) redirect(await localHref("/"));
  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (!user) redirect(await localHref("/login"));
  // The cookie remembers it for this account when they leave part-way and come back without the link.
  const fromInstagram = (await searchParams).then === "instagram" || (await cookies()).get(AFTER_SETUP_COOKIE)?.value === `instagram.${user.id}`;
  const afterSetup = fromInstagram ? "/subscription/instagram" : undefined;

  // Everything the page needs is asked for at once.
  const [family, savedStep, subscribed, headerStore] = await Promise.all([
    getFamilyOnboarding(supabase, user.id).catch(() => ({ parentName: "", role: null, completed: false, kids: [] })),
    getOnboardingStep(supabase, user.id),
    hasActiveSubscription(supabase, user.id).catch(() => false),
    headers(),
  ]);
  // Setup is done once. Anyone who has finished it and lands here again (a reload, the back button, an old link)
  // goes to the home page. Children are managed on their own pages (/kids).
  if (family.completed) redirect(await localHref(afterSetup ?? "/"));
  // Subscribers never see the plan offer. Razorpay (rupee) pricing applies in India, matching the subscription page.
  const country = headerStore.get("x-vercel-ip-country");
  return <OnboardingFlow initialFamily={family} savedStep={savedStep} showPlans={!subscribed && !afterSetup} inIndia={!country || country === "IN"} afterSetup={afterSetup} userId={user.id} />;
}
