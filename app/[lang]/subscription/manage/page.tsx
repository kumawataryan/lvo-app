import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

import { ManageSubscriptionScreen } from "./manage-screen";
import { getInstagramSubscription } from "@/lib/instagram/server";
import { getActivePurchase } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getFamilyOnboarding } from "@/lib/onboarding/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("subscription");
  return { title: t("manage.metaTitle") };
}

export default async function ManageSubscriptionPage() {
  if (!isSupabaseConfigured()) redirect(await localHref("/subscription"));

  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (!user) redirect(await localHref("/login"));
  const onboarding = await getFamilyOnboarding(supabase, user.id).catch(() => null);
  if (!onboarding?.completed) redirect(await localHref("/onboarding"));

  const purchase = await getActivePurchase(supabase, user.id).catch(() => null);
  if (!purchase) {
    const instagram = await getInstagramSubscription(user.id).catch(() => null);
    redirect(await localHref(instagram && instagram.status !== "started" ? "/subscription/instagram" : "/subscription"));
  }

  return <ManageSubscriptionScreen purchase={purchase} />;
}
