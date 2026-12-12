import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

import { ManageSubscriptionScreen } from "./manage-screen";
import { getInstagramSubscription } from "@/lib/instagram/server";
import { getActivePurchase } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getFamilyOnboarding } from "@/lib/onboarding/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your subscription" };

export default async function ManageSubscriptionPage() {
  if (!isSupabaseConfigured()) redirect("/subscription");

  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (!user) redirect("/login");
  const onboarding = await getFamilyOnboarding(supabase, user.id).catch(() => null);
  if (!onboarding?.completed) redirect("/onboarding");

  const purchase = await getActivePurchase(supabase, user.id).catch(() => null);
  if (!purchase) {
    const instagram = await getInstagramSubscription(user.id).catch(() => null);
    redirect(instagram && instagram.status !== "started" ? "/subscription/instagram" : "/subscription");
  }

  return <ManageSubscriptionScreen purchase={purchase} />;
}
