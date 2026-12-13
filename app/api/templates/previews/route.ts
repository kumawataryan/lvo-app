import { canUserAddTemplates, isTemplateAdmin } from "@/lib/auth/permissions";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { listPreviewedIds } from "@/lib/templates/previews";

// The crafts this person manages that do not show their pages yet. A ZIP has no pages to show.
export async function GET() {
  const { data: { user } } = await (await createSupabaseAuthServerClient()).auth.getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (!canUserAddTemplates(user)) return Response.json({ error: "You do not have permission to do this." }, { status: 403 });
  try {
    let query = createSupabaseServiceRoleClient().from("templates").select("id, title, printable_path").not("printable_path", "is", null).neq("status", "archived").order("sort_order");
    if (!isTemplateAdmin(user)) query = query.eq("created_by", user.id);
    const [{ data, error }, done] = await Promise.all([query, listPreviewedIds()]);
    if (error) throw new Error(error.message);
    const missing = data.filter((row) => !done.has(row.id) && !/\.zip$/i.test(row.printable_path)).map(({ id, title }) => ({ id, title }));
    return Response.json({ missing }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Unable to list crafts without page previews", error);
    return Response.json({ error: "Couldn’t check the page previews." }, { status: 500 });
  }
}
