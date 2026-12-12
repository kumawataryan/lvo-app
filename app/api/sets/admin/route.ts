import { revalidateTag } from "next/cache";

import { isTemplateAdmin } from "@/lib/auth/permissions";
import { deleteDropboxFile } from "@/lib/dropbox/server";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/templates/slug";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_ITEMS = 60;

async function requireAdmin() {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: Response.json({ error: "Please sign in again." }, { status: 401 }) };
  if (!isTemplateAdmin(user)) return { error: Response.json({ error: "Only admins can manage sets." }, { status: 403 }) };
  return { user, supabase: createSupabaseServiceRoleClient() };
}

// Creates a set, or saves changes to one (when `id` is sent): its details, its combined file and its crafts in order.
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const { user, supabase } = auth;

  const body = await request.json().catch(() => null) as { id?: unknown; name?: unknown; slug?: unknown; description?: unknown; status?: unknown; printablePath?: unknown; templateIds?: unknown } | null;
  const id = typeof body?.id === "string" && UUID_PATTERN.test(body.id) ? body.id : null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const slug = slugify(typeof body?.slug === "string" && body.slug.trim() ? body.slug : name);
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  const status = body?.status === "published" ? "published" : "draft";
  const printablePath = typeof body?.printablePath === "string" && body.printablePath ? body.printablePath : null;
  const templateIds = Array.isArray(body?.templateIds) ? [...new Set(body.templateIds.filter((value): value is string => typeof value === "string" && UUID_PATTERN.test(value)))] : [];

  if (!name || name.length > 120) return Response.json({ error: "Add a name under 120 characters." }, { status: 400 });
  if (!slug) return Response.json({ error: "Enter a link name with letters or numbers." }, { status: 400 });
  if (description.length > 400) return Response.json({ error: "Keep the description under 400 characters." }, { status: 400 });
  if (templateIds.length > MAX_ITEMS) return Response.json({ error: `A set can hold up to ${MAX_ITEMS} crafts.` }, { status: 400 });
  if (status === "published" && templateIds.length < 2) return Response.json({ error: "Add at least 2 crafts before publishing a set." }, { status: 400 });
  if (printablePath && !printablePath.startsWith("/lvo-files/")) return Response.json({ error: "Upload the full-set file again." }, { status: 400 });

  const { data: taken } = await supabase.from("template_sets").select("id").eq("slug", slug).maybeSingle();
  if (taken && taken.id !== id) return Response.json({ error: "Another set already uses this link name." }, { status: 409 });

  const previous = id ? (await supabase.from("template_sets").select("printable_path").eq("id", id).maybeSingle()).data : null;
  const values = { name, slug, description, status, printable_path: printablePath, updated_at: new Date().toISOString() };
  const saved = id
    ? await supabase.from("template_sets").update(values).eq("id", id).select("id").maybeSingle()
    : await supabase.from("template_sets").insert({ ...values, created_by: user.id }).select("id").maybeSingle();
  if (saved.error || !saved.data) {
    console.error("Unable to save the set", saved.error);
    return Response.json({ error: saved.error?.code === "PGRST205" ? "Sets are not set up in the database yet." : "Could not save this set." }, { status: saved.error?.code === "PGRST205" ? 503 : 500 });
  }
  const setId = saved.data.id as string;

  // The crafts are replaced as a whole, so the order sent is the order kept.
  const cleared = await supabase.from("template_set_items").delete().eq("set_id", setId);
  const added = cleared.error || !templateIds.length ? cleared : await supabase.from("template_set_items").insert(templateIds.map((templateId, position) => ({ set_id: setId, template_id: templateId, position })));
  if (added.error) {
    console.error("Unable to save the set's crafts", added.error);
    return Response.json({ error: "The set was saved, but its crafts could not be. Try saving again." }, { status: 500 });
  }

  // A replaced or removed combined file is no longer needed.
  if (previous?.printable_path && previous.printable_path !== printablePath) await deleteDropboxFile(previous.printable_path).catch(() => undefined);
  revalidateTag("templates", { expire: 0 });
  return Response.json({ id: setId, slug });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID_PATTERN.test(id)) return Response.json({ error: "Invalid set." }, { status: 400 });
  const { data, error } = await auth.supabase.from("template_sets").delete().eq("id", id).select("printable_path").maybeSingle();
  if (error) {
    console.error("Unable to delete the set", error);
    return Response.json({ error: "Could not delete this set." }, { status: 500 });
  }
  if (data?.printable_path) await deleteDropboxFile(data.printable_path).catch(() => undefined);
  revalidateTag("templates", { expire: 0 });
  return Response.json({ ok: true });
}
