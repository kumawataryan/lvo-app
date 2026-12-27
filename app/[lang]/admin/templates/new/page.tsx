import { getAdminViewer } from "@/lib/admin/access";
import { listActiveAffiliateProducts } from "@/lib/templates/repository";
import { AddTemplateForm } from "./add-template-form";

export const metadata = { title: "Add template" };

export default async function AddTemplatePage() {
  const { supabase } = await getAdminViewer();

  const [{ data: categories }, affiliateOptions] = await Promise.all([
    supabase
      .from("template_categories")
      .select("id, name, slug, parent_id")
      .eq("is_active", true)
      .order("sort_order"),
    listActiveAffiliateProducts().catch(() => []),
  ]);

  return <AddTemplateForm
    categories={(categories ?? []).map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      parentId: category.parent_id,
    }))}
    affiliateOptions={affiliateOptions}
  />;
}
