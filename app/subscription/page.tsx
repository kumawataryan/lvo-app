import { pageMeta } from "@/lib/seo";
import { getSessionUser } from "@/lib/auth/session";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { SubscriptionScreen } from "./subscription-screen";
import { PLAN_ORDER, type PlanId } from "@/lib/payments/plans";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getFamilyOnboarding } from "@/lib/onboarding/server";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ title: "Subscribe", description: "Unlock every craft template with a Lovely subscription.", path: "/subscription" });

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  // The plan comes back in the URL after login, so the choice made before signing in is kept.
  const [{ plan }, headerStore] = await Promise.all([searchParams, headers()]);
  // Razorpay only charges in INR, so it's offered to visitors in India. Vercel sets this header; when it's
  // missing (local dev) we treat the visitor as Indian, matching the rupee pricing in the app layout.
  const country = headerStore.get("x-vercel-ip-country");
  const inIndia = !country || country === "IN";
  const initialProps = { initialPlan: PLAN_ORDER.find((id): id is PlanId => id === plan), inIndia };

  if (!isSupabaseConfigured()) return <SubscriptionScreen {...initialProps} />;

  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  // The children's avatars and names personalise the title ("Unlock every craft for Aarav & Mia").
  let kids: Array<{ id: string; name: string; avatar: string }> = [];
  if (user) {
    const onboarding = await getFamilyOnboarding(supabase, user.id).catch(() => null);
    if (!onboarding?.completed) redirect("/onboarding");
    kids = onboarding.kids.map(({ id, name, avatar }) => ({ id, name, avatar }));
  }
  const subscribed = user ? await hasActiveSubscription(supabase, user.id).catch(() => false) : false;
  if (subscribed) redirect("/");

  return <SubscriptionScreen {...initialProps} kids={kids} />;
}
