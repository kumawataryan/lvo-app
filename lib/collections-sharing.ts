import "server-only";

import { cache } from "react";

import { getInviteCode, randomCode } from "@/lib/invites/server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { getCardsByIds } from "@/lib/templates/cached";

/** What friends see instead of the name of a child's collection: that name is the child's own, so it is never shown. */
const PRIVATE_NAME = "Crafts we love";

/** A collection's public link, and the name friends see on it. */
export type CollectionShare = { slug: string; name: string; /** True when `name` is the standard one: pages show it in the visitor's language (sharing.privateName). */ hidden: boolean };
type ShareRow = { slug: string; hide_name: boolean };

const shareOf = (row: ShareRow, name: string, isChilds: boolean): CollectionShare => ({ slug: row.slug, name: row.hide_name || isChilds ? PRIVATE_NAME : name, hidden: row.hide_name || isChilds });

/** The public name a collection would get, shown to the owner before they make the link. */
export const publicCollectionName = (name: string, isChilds: boolean) => (isChilds ? PRIVATE_NAME : name);

/** The link of a collection, for its owner's page. Null when it is not shared. */
export async function getCollectionShare(collection: { id: string; name: string }, isChilds: boolean): Promise<CollectionShare | null> {
  const { data, error } = await createSupabaseServiceRoleClient().from("collection_shares").select("slug, hide_name").eq("collection_id", collection.id).maybeSingle();
  if (error) console.error("Unable to read a collection link", error);
  return data ? shareOf(data, collection.name, isChilds) : null;
}

/** Makes the public link of a collection (or gives the one it has). The caller has checked that it is theirs. */
export async function shareCollection(userId: string, collection: { id: string; name: string }, isChilds: boolean): Promise<CollectionShare> {
  const supabase = createSupabaseServiceRoleClient();
  // Friends who join from this link count as invited by its owner.
  await getInviteCode(userId);
  const { error } = await supabase.from("collection_shares").upsert({ collection_id: collection.id, user_id: userId, slug: randomCode(12), hide_name: isChilds }, { onConflict: "collection_id", ignoreDuplicates: true });
  if (error) throw error;
  const { data, error: readError } = await supabase.from("collection_shares").select("slug, hide_name").eq("collection_id", collection.id).single();
  if (readError) throw readError;
  return shareOf(data, collection.name, isChilds);
}

/** Ends the link. Sharing again later makes a new one, so the old link never comes back to life. */
export async function stopSharingCollection(userId: string, collectionId: string) {
  const { error } = await createSupabaseServiceRoleClient().from("collection_shares").delete().eq("collection_id", collectionId).eq("user_id", userId);
  if (error) throw error;
}

type SharedRow = ShareRow & { user_id: string; collection: { id: string; name: string; items: Array<{ template_id: string }>; kids: Array<{ id: string }> | { id: string } | null } };

/** A shared collection as its public page shows it. Null when there is no such link (any more). Nothing in it says who shared it. */
export const getSharedCollection = cache(async (slug: string) => {
  if (!/^[a-z0-9]{12}$/.test(slug)) return null;
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase
    .from("collection_shares")
    .select("slug, hide_name, user_id, collection:template_collections(id, name, items:template_collection_items(template_id), kids(id))")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`Unable to load the shared collection: ${error.message}`);
  if (!data) return null;
  const row = data as unknown as SharedRow;
  const isChilds = Array.isArray(row.collection.kids) ? row.collection.kids.length > 0 : Boolean(row.collection.kids);
  const [templates, inviteCode] = await Promise.all([
    getCardsByIds(row.collection.items.map((item) => item.template_id)),
    getInviteCode(row.user_id),
  ]);
  return { ...shareOf(row, row.collection.name, isChilds), templates, inviteCode };
});
