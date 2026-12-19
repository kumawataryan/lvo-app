import { apiTranslator } from "@/i18n/api";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const t = apiTranslator(request, "api");
  const { id } = await context.params;
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: t("signInAgain") }, { status: 401 });

  let body: { name?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: t("invalidRequest") }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 60) return Response.json({ error: t("enterCollectionName") }, { status: 400 });

  const { data, error } = await supabase.from("template_collections")
    .update({ name })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, name")
    .maybeSingle();

  if (error?.code === "23505") return Response.json({ error: t("collectionNameTaken") }, { status: 409 });
  if (error) return Response.json({ error: t("renameCollectionFailed") }, { status: 500 });
  if (!data) return Response.json({ error: t("collectionNotFound") }, { status: 404 });
  return Response.json({ collection: data });
}
