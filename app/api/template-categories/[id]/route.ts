import { categoryCopyColumns, categoryWriteError, checkCategoryPlacement, nextCategorySortOrder, refreshCategoryCaches, requireCategoryManager } from "@/lib/templates/category-admin";
import { isUuid, parseTemplateCategoryInput } from "@/lib/templates/category-validation";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return Response.json({ error: "Invalid category." }, { status: 400 });
  const auth = await requireCategoryManager();
  if ("error" in auth) return auth.error;

  const parsed = parseTemplateCategoryInput(await request.json().catch(() => null));
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  const { value } = parsed;
  const placementError = await checkCategoryPlacement(auth.supabase, value, id);
  if (placementError) return Response.json({ error: placementError }, { status: 400 });

  const { data: current } = await auth.supabase.from("template_categories").select("parent_id").eq("id", id).maybeSingle();
  if (!current) return Response.json({ error: "This category no longer exists." }, { status: 404 });
  // A category moved to another group goes to the end of it; otherwise it keeps its position.
  const moved = (current.parent_id ?? null) !== value.parentId;
  const sortOrder = moved ? await nextCategorySortOrder(auth.supabase, value.parentId) : null;

  const { data, error } = await auth.supabase
    .from("template_categories")
    .update({ name: value.name, slug: value.slug, parent_id: value.parentId, is_active: value.isActive, ...categoryCopyColumns(value), ...(sortOrder === null ? {} : { sort_order: sortOrder }) })
    .eq("id", id)
    .select("id");
  if (error) {
    console.error("Unable to update template category", error);
    return categoryWriteError(error, "Could not save this category.");
  }
  if (!data?.length) return Response.json({ error: "This category no longer exists." }, { status: 404 });
  refreshCategoryCaches();
  return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return Response.json({ error: "Invalid category." }, { status: 400 });
  const auth = await requireCategoryManager();
  if ("error" in auth) return auth.error;

  // Assignments and subcategories block the delete (on delete restrict), so templates are never left without a category.
  const { error } = await auth.supabase.from("template_categories").delete().eq("id", id);
  if (error) {
    console.error("Unable to delete template category", error);
    return categoryWriteError(error, "Could not delete this category.");
  }
  refreshCategoryCaches();
  return Response.json({ ok: true });
}
