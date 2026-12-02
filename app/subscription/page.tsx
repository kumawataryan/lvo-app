import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { SubscriptionScreen } from "./subscription-screen";
import { GATEWAYS, PLAN_ORDER, type Gateway, type PlanId } from "@/lib/payments/plans";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getFamilyOnboarding } from "@/lib/onboarding/server";

export const dynamic = "force-dynamic";

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<{ plan?: string; gateway?: string }> }) {
  // Plan and gateway come back in the URL after login so the choice made before signing in is kept.
  const [{ plan, gateway }, headerStore] = await Promise.all([searchParams, headers()]);
  // Razorpay only charges in INR, so it's offered to visitors in India. Vercel sets this header; when it's
  // missing (local dev) we treat the visitor as Indian, matching the rupee pricing in the app layout.
  const country = headerStore.get("x-vercel-ip-country");
  const inIndia = !country || country === "IN";
  const initialPlan = PLAN_ORDER.find((id): id is PlanId => id === plan);
  const initialGateway = GATEWAYS.find((item) => item.id === gateway && (inIndia || item.id !== "razorpay"))?.id as Gateway | undefined;
  const initialProps = { initialPlan, initialGateway: initialGateway ?? null, inIndia };

  if (!isSupabaseConfigured()) return <SubscriptionScreen {...initialProps} />;

  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  // Kids' names personalise the title ("Unlock all premium templates for Aarav & Mia").
  let kidNames: string[] = [];
  if (user) {
    const onboarding = await getFamilyOnboarding(supabase, user.id).catch(() => null);
    if (!onboarding?.completed) redirect("/onboarding");
    kidNames = onboarding.kids.map((kid) => kid.name).filter(Boolean);
  }
  const subscribed = user ? await hasActiveSubscription(supabase, user.id).catch(() => false) : false;
  if (subscribed) redirect("/");

  return <SubscriptionScreen {...initialProps} kidNames={kidNames} />;
}
