import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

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
  const collection = await getSharedCollection(slug);
  // Shared with friends, not with the world: search engines never list it.
  const robots = { index: false, follow: false };
  if (!collection) return { robots };
  const count = collection.templates.length;
  return { ...pageMeta({ title: collection.name, description: `${count} printable ${count === 1 ? "craft" : "crafts"} to make together.`, path: `/c/${slug}`, image: collection.templates[0]?.thumbnailUrl }), robots };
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
  const [collection, { signedIn, ready, subscribed }] = await Promise.all([getSharedCollection(slug), accountPromise]);
  if (!collection) notFound();
  const visit: InviteVisit = { code: collection.inviteCode, source: "collection", slug };
  if (!ready) redirect(inviteStartPath(visit));
  return (
    <>
      {signedIn ? null : <RememberInvite {...visit} />}
      <SharedCollectionScreen slug={slug} name={collection.name} templates={collection.templates} signedIn={signedIn} subscribed={subscribed} />
    </>
  );
}
