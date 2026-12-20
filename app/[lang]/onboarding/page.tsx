import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { localHref } from "@/i18n/server";

import { getFamilyOnboarding, getOnboardingStep } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { OnboardingFlow } from "./onboarding-flow";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("onboarding");
  return { title: t("metaTitle") };
}

/**
 * The profile: who someone is, and their children. Nobody is sent here: a new account goes straight to the crafts,
 * and is offered this page afterwards. `?next=` is the page they came from, and go back to.
 */
export default async function ProfileSetupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!isSupabaseConfigured()) redirect(await localHref("/"));
  const [{ next: requested }, supabase] = await Promise.all([searchParams, createSupabaseAuthServerClient()]);
  const next = typeof requested === "string" && requested.startsWith("/") && !requested.startsWith("//") ? requested : "/";
  const user = await getSessionUser(supabase);
  if (!user) redirect(await localHref(`/login?next=${encodeURIComponent(next === "/" ? "/onboarding" : `/onboarding?next=${encodeURIComponent(next)}`)}`));

  const [family, savedStep] = await Promise.all([
    getFamilyOnboarding(supabase, user.id).catch(() => ({ parentName: "", role: null, completed: false, kids: [] })),
    getOnboardingStep(supabase, user.id),
  ]);
  // The profile is filled in once. Anyone who has done it and lands here again (a reload, the back button, an old
  // link) goes on to where they were headed. Children are managed on their own pages (/kids).
  if (family.completed) redirect(await localHref(next));
  return <OnboardingFlow initialFamily={family} savedStep={savedStep} next={next} userId={user.id} />;
}
