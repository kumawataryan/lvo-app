import { getSessionUser } from "@/lib/auth/session";
import { notFound, redirect } from "next/navigation";

import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { getCollectionShare, publicCollectionName } from "@/lib/collections-sharing";
import { getCardsByIds } from "@/lib/templates/cached";
import { CollectionScreen } from "./collection-screen";
import { hasActiveSubscription } from "@/lib/payments/repository";

export const dynamic = "force-dynamic";
export const metadata = { title: "Collection" };

export default async function CollectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (!user) redirect("/login");

  const onboarding = await getFamilyOnboarding(supabase, user.id).catch(() => null);
  if (!onboarding?.completed) redirect("/onboarding");

  const [{ data: collection }, { data: kid }, subscribed] = await Promise.all([
    supabase.from("template_collections").select("id, name, template_collection_items(template_id)").eq("id", id).eq("user_id", user.id).maybeSingle(),
    supabase.from("kids").select("avatar").eq("collection_id", id).eq("user_id", user.id).maybeSingle(),
    hasActiveSubscription(supabase, user.id).catch(() => false),
  ]);

  if (!collection) notFound();
  const [templates, share] = await Promise.all([
    getCardsByIds((collection.template_collection_items ?? []).map((item: { template_id: string }) => item.template_id)),
    getCollectionShare(collection, Boolean(kid)),
  ]);

  return (
    <CollectionScreen
      collection={{ id: collection.id, name: collection.name, childAvatar: kid?.avatar ?? null }}
      publicName={publicCollectionName(collection.name, Boolean(kid))}
      share={share}
      templates={templates}
      subscribed={subscribed}
    />
  );
}
