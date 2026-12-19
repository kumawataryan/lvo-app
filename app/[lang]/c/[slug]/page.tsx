import { localized } from "@/lib/content/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { localHref } from "@/i18n/server";

import { RememberInvite } from "@/components/remember-invite";
import { getSessionUser } from "@/lib/auth/session";
import { getSharedCollection } from "@/lib/collections-sharing";
import { inviteStartPath, type InviteVisit } from "@/lib/invites/shared";
import { isOnboardingCompleted } from "@/lib/onboarding/server";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { pageMeta } from "@/lib/seo";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { SharedCollectionScreen } from "./shared-collection-screen";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const collection = await localized(getSharedCollection(slug));
  // Shared with friends, not with the world: search engines never list it.
  const robots = { index: false, follow: false };
  if (!collection) return { robots };
  const [t, tSharing, locale] = await Promise.all([getTranslations("collections"), getTranslations("sharing"), getLocale()]);
  return { ...pageMeta({ title: collection.hidden ? tSharing("privateName") : collection.name, description: t("sharedMetaDescription", { count: collection.templates.length }), path: `/c/${slug}`, image: collection.templates[0]?.thumbnailUrl, locale: locale as Locale }), robots };
}

// A collection someone made a public link for. Open to everyone, signed in or not.
export default async function SharedCollectionPage({ params }: Props) {
  const { slug } = await params;
  const accountPromise = (async () => {
    const supabase = await createSupabaseAuthServerClient();
    const user = await getSessionUser(supabase);
    if (!user) return { signedIn: false, ready: true, subscribed: false };
    const [ready, subscribed] = await Promise.all([isOnboardingCompleted(supabase, user.id).catch(() => true), hasActiveSubscription(supabase, user.id).catch(() => false)]);
    return { signedIn: true, ready, subscribed };
  })();
  const [collection, { signedIn, ready, subscribed }] = await Promise.all([localized(getSharedCollection(slug)), accountPromise]);
  if (!collection) notFound();
  const visit: InviteVisit = { code: collection.inviteCode, source: "collection", slug };
  if (!ready) redirect(await localHref(inviteStartPath(visit)));
  const name = collection.hidden ? (await getTranslations("sharing"))("privateName") : collection.name;
  return (
    <>
      {signedIn ? null : <RememberInvite {...visit} />}
      <SharedCollectionScreen slug={slug} name={name} templates={collection.templates} signedIn={signedIn} subscribed={subscribed} />
    </>
  );
}
