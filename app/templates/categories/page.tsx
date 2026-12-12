import { redirect } from "next/navigation";

import { canUserAddTemplates } from "@/lib/auth/permissions";
import { getActivePurchase } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { categoryCopy } from "@/lib/templates/category-copy";
import { ManageCategoriesScreen, type AdminTemplateCategory } from "./manage-categories-screen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manage categories" };

export default async function ManageCategoriesPage() {
  const authClient = await createSupabaseAuthServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) redirect("/login");
  if (!canUserAddTemplates(user)) redirect("/");

  // The service role also sees hidden categories, which the public read policy leaves out.
  const supabase = createSupabaseServiceRoleClient();
  const [{ data, error }, { data: assignments }, purchase] = await Promise.all([
    supabase.from("template_categories").select("*").order("sort_order").order("name"),
    supabase.from("template_category_assignments").select("category_id"),
    getActivePurchase(authClient, user.id).catch(() => null),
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

  return <ManageCategoriesScreen initialCategories={categories} subscribed={Boolean(purchase)} />;
}
