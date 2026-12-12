import { redirect } from "next/navigation";

import { isTemplateAdmin } from "@/lib/auth/permissions";
import { getActivePurchase } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { isMissingTable } from "@/lib/templates/redirect-admin";
import { categoryPath } from "@/lib/templates/category-path";
import { RedirectsScreen, type AdminRedirect } from "./redirects-screen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Redirects" };

type RedirectRow = {
  id: string;
  old_slug: string;
  created_at: string;
  template: { slug: string; title: string; status: string } | null;
  category: { slug: string; name: string; is_active: boolean; parent: { slug: string } | null } | null;
};

export default async function RedirectsPage() {
  const authClient = await createSupabaseAuthServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) redirect("/login");
  if (!isTemplateAdmin(user)) redirect("/");

  const supabase = createSupabaseServiceRoleClient();
  const [{ data, error }, purchase] = await Promise.all([
    supabase
      .from("slug_redirects")
      .select("id, old_slug, created_at, template:templates(slug, title, status), category:template_categories(slug, name, is_active, parent:parent_id(slug))")
      .order("created_at", { ascending: false })
      .limit(500),
    getActivePurchase(authClient, user.id).catch(() => null),
  ]);
  const notSetUp = isMissingTable(error);
  if (error && !notSetUp) throw new Error(`Unable to load redirects: ${error.message}`);

  const redirects: AdminRedirect[] = ((data ?? []) as unknown as RedirectRow[]).flatMap((row): AdminRedirect[] => {
    if (row.template) {
      return [{ id: row.id, kind: "template" as const, oldPath: `/t/${row.old_slug}`, newPath: `/t/${row.template.slug}`, name: row.template.title, live: row.template.status === "published", createdAt: row.created_at }];
    }
    if (row.category) {
      return [{ id: row.id, kind: "category" as const, oldPath: `/categories/${row.old_slug}`, newPath: categoryPath(row.category.parent?.slug ?? row.category.slug, row.category.parent ? row.category.slug : null), name: row.category.name, live: row.category.is_active, createdAt: row.created_at }];
    }
    return [];
  });

  return <RedirectsScreen initialRedirects={redirects} notSetUp={notSetUp} subscribed={Boolean(purchase)} />;
}
