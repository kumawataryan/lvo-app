import { apiTranslator } from "@/i18n/api";
import { shareCollection, stopSharingCollection } from "@/lib/collections-sharing";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string }> };

/** Makes a public link for one of the person's own collections. */
export async function POST(request: Request, { params }: Context) {
  const t = apiTranslator(request, "api");
  const { id } = await params;
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: t("signInAgain") }, { status: 401 });

  const [{ data: collection, error }, { data: kid, error: kidError }] = await Promise.all([
    supabase.from("template_collections").select("id, name").eq("id", id).eq("user_id", user.id).maybeSingle(),
    supabase.from("kids").select("id").eq("collection_id", id).eq("user_id", user.id).maybeSingle(),
  ]);
  // Without knowing whether this is a child's collection, its name might be the child's: no link is made.
  if (error || kidError) return Response.json({ error: t("makeLinkFailed") }, { status: 500 });
  if (!collection) return Response.json({ error: t("collectionNotFound") }, { status: 404 });

  try {
    return Response.json({ share: await shareCollection(user.id, collection, Boolean(kid)) });
  } catch (shareError) {
    console.error("Unable to share a collection", shareError);
    return Response.json({ error: t("makeLinkFailed") }, { status: 500 });
  }
}

/** Ends the public link. */
export async function DELETE(request: Request, { params }: Context) {
  const t = apiTranslator(request, "api");
  const { id } = await params;
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: t("signInAgain") }, { status: 401 });
  try {
    await stopSharingCollection(user.id, id);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Unable to stop sharing a collection", error);
    return Response.json({ error: t("stopSharingFailed") }, { status: 500 });
  }
}
