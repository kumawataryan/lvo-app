import { categoryCopyColumns, categoryWriteError, checkCategoryPlacement, nextCategorySortOrder, refreshCategoryCaches, requireCategoryManager } from "@/lib/templates/category-admin";
import { parseTemplateCategoryInput } from "@/lib/templates/category-validation";

export async function POST(request: Request) {
  const auth = await requireCategoryManager();
  if ("error" in auth) return auth.error;

  const parsed = parseTemplateCategoryInput(await request.json().catch(() => null));
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  const { value } = parsed;
  const placementError = await checkCategoryPlacement(auth.supabase, value, null);
  if (placementError) return Response.json({ error: placementError }, { status: 400 });

  const sortOrder = await nextCategorySortOrder(auth.supabase, value.parentId);
  const { data, error } = await auth.supabase
    .from("template_categories")
    .insert({ name: value.name, slug: value.slug, parent_id: value.parentId, sort_order: sortOrder, is_active: value.isActive, ...categoryCopyColumns(value) })
    .select("id")
    .single();
  if (error || !data) {
    console.error("Unable to create template category", error);
    return categoryWriteError(error, "Could not save this category.");
  }
  refreshCategoryCaches();
  return Response.json({ id: data.id });
}
