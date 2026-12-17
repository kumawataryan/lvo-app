import { getAdminViewer } from "@/lib/admin/access";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { categoryCopy } from "@/lib/templates/category-copy";
import { ManageCategoriesScreen, type AdminTemplateCategory } from "./manage-categories-screen";

export const metadata = { title: "Categories" };

export default async function ManageCategoriesPage() {
  await getAdminViewer();

  // The service role also sees hidden categories, which the public read policy leaves out.
  const supabase = createSupabaseServiceRoleClient();
  const [{ data, error }, { data: assignments }] = await Promise.all([
    supabase.from("template_categories").select("*").order("sort_order").order("name"),
    supabase.from("template_category_assignments").select("category_id"),
  ]);
  if (error) throw new Error(`Unable to load template categories: ${error.message}`);

  const templateCounts = new Map<string, number>();
  for (const { category_id: categoryId } of assignments ?? []) templateCounts.set(categoryId, (templateCounts.get(categoryId) ?? 0) + 1);

  const categories: AdminTemplateCategory[] = (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    parentId: row.parent_id,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    // What the page shows now: the saved text, or the built-in text until one is saved.
    ...categoryCopy({ ...row, heading: row.heading ?? null }),
    templateCount: templateCounts.get(row.id) ?? 0,
  }));

  return <ManageCategoriesScreen initialCategories={categories} />;
}
