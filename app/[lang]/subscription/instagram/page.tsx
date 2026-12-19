import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

import { InstagramScreen, type InstagramState } from "./instagram-screen";
import { getInstagramSubscription, RENEWAL_WINDOW_DAYS, type InstagramSubscription } from "@/lib/instagram/server";
import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("instagram");
  return { title: t("metaTitle") };
}

function toState(row: InstagramSubscription): InstagramState {
  const now = Date.now();
  const endsAt = row.access_until ? new Date(row.access_until).getTime() : 0;
  return {
    username: row.ig_username,
    code: row.code,
    status: row.status,
    accessUntil: row.access_until,
    rejectReason: row.reject_reason,
    active: endsAt > now,
    endingSoon: endsAt > now && endsAt - now <= RENEWAL_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  };
}

export default async function InstagramSubscriptionPage() {
  if (!isSupabaseConfigured()) redirect(await localHref("/subscription"));

  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  // Sign in first: the subscription is linked to an account. The sign-in page says why (reason=instagram).
  if (!user) redirect(await localHref(`/login?reason=instagram&next=${encodeURIComponent("/subscription/instagram")}`));
  // New accounts finish setup first, then come straight back here (without the plan offer on the way).
  const onboarding = await getFamilyOnboarding(supabase, user.id).catch(() => null);
  if (!onboarding?.completed) redirect(await localHref("/onboarding?then=instagram"));

  const row = await getInstagramSubscription(user.id).catch((error) => {
    console.error("Unable to load Instagram subscription", error);
    return null;
  });
  return <InstagramScreen initial={row ? toState(row) : null} />;
}
