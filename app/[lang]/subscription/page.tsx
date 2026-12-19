import type { Metadata } from "next";
import { after } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";

import { recordMilestone } from "@/lib/analytics/server";
import { pageMeta } from "@/lib/seo";
import { getSessionUser } from "@/lib/auth/session";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

import { SubscriptionScreen } from "./subscription-screen";
import { getInstagramForPage } from "@/lib/instagram/server";
import { PLAN_ORDER, type PlanId } from "@/lib/payments/plans";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getFamilyOnboarding } from "@/lib/onboarding/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("subscription");
  return pageMeta({ title: t("meta.title"), description: t("meta.description"), path: "/subscription", locale: await getLocale() });
}

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<{ plan?: string; paypal?: string; stripe?: string }> }) {
  // The plan comes back in the URL after login, so the choice made before signing in is kept.
  const [{ plan, paypal, stripe }, headerStore] = await Promise.all([searchParams, headers()]);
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
    if (!onboarding?.completed) redirect(await localHref("/onboarding"));
    kids = onboarding.kids.map(({ id, name, avatar }) => ({ id, name, avatar }));
  }
  const subscribed = user ? await hasActiveSubscription(supabase, user.id).catch(() => false) : false;
  if (subscribed) redirect(await localHref("/"));
  // Their Instagram subscription is being checked: show that instead of asking them to pay again. Someone coming
  // back from a payment stays here, to see how it went.
  if (user && !paypal && !stripe && (await getInstagramForPage(user.id))?.status === "pending") redirect(await localHref("/subscription/instagram"));

  // For the admin's funnel: the first time this person looked at the plans.
  if (user) after(() => recordMilestone(user.id, "plans_viewed"));
  return <SubscriptionScreen {...initialProps} kids={kids} />;
}
