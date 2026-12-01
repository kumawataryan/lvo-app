import { isMissingTable, MISSING_TABLE_MESSAGE, requireRedirectAdmin } from "@/lib/templates/redirect-admin";
import { isUuid } from "@/lib/templates/category-validation";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return Response.json({ error: "Invalid redirect." }, { status: 400 });
  const auth = await requireRedirectAdmin();
  if ("error" in auth) return auth.error;

  const { error } = await auth.supabase.from("slug_redirects").delete().eq("id", id);
  if (isMissingTable(error)) return Response.json({ error: MISSING_TABLE_MESSAGE }, { status: 503 });
  if (error) {
    console.error("Unable to delete redirect", error);
    return Response.json({ error: "Could not remove this redirect." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
