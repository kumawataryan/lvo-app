import "server-only";

import { revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";

import { canUserAddTemplates } from "@/lib/auth/permissions";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { categorySegment } from "./category-path";
import type { TemplateCategoryInput } from "./category-validation";

// Categories have no write policy for signed-in users, so changes go through the service role after this check.
export async function requireCategoryManager() {
  const authClient = await createSupabaseAuthServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return { error: Response.json({ error: "Please sign in again." }, { status: 401 }) };
  if (!canUserAddTemplates(user)) return { error: Response.json({ error: "You don't have permission to manage categories." }, { status: 403 }) };
  return { supabase: createSupabaseServiceRoleClient() };
}

// Keeps categories two levels deep (a subcategory's parent must be a main category, and a main category with
// subcategories stays a main category) and stops two categories in the same group from sharing a name.
export async function checkCategoryPlacement(supabase: SupabaseClient, input: TemplateCategoryInput, categoryId: string | null) {
  let parentSlug = "";
  if (input.parentId) {
    if (input.parentId === categoryId) return "A category can't be inside itself.";
    const { data: parent } = await supabase.from("template_categories").select("id, parent_id, slug").eq("id", input.parentId).maybeSingle();
    if (!parent || parent.parent_id) return "Choose a main category as the group.";
    parentSlug = parent.slug;
    if (categoryId) {
      const { count } = await supabase.from("template_categories").select("id", { count: "exact", head: true }).eq("parent_id", categoryId);
      if (count) return "This category has subcategories, so it must stay a main category.";
    }
  }

  let siblings = supabase.from("template_categories").select("id, name, slug");
  siblings = input.parentId ? siblings.eq("parent_id", input.parentId) : siblings.is("parent_id", null);
  const { data } = await siblings;
  const duplicate = (data ?? []).find((sibling) => sibling.id !== categoryId && sibling.name.trim().toLowerCase() === input.name.toLowerCase());
  if (duplicate) return `There's already a category called "${duplicate.name}" here.`;
  // e.g. "tracing" and "activities-tracing" would both be /categories/activities/tracing.
  const sameAddress = parentSlug && (data ?? []).find((sibling) => sibling.id !== categoryId && categorySegment(parentSlug, sibling.slug) === categorySegment(parentSlug, input.slug));
  if (sameAddress) return `"${sameAddress.name}" already uses this link.`;
  return null;
}

// New categories go to the end of their group.
export async function nextCategorySortOrder(supabase: SupabaseClient, parentId: string | null) {
  let query = supabase.from("template_categories").select("sort_order").order("sort_order", { ascending: false }).limit(1);
  query = parentId ? query.eq("parent_id", parentId) : query.is("parent_id", null);
  const { data } = await query;
  return (data?.[0]?.sort_order ?? 0) + 10;
}

// Heading and subtext are written only when sent, so other edits work before their columns exist.
export function categoryCopyColumns({ heading, subtext }: TemplateCategoryInput) {
  return { ...(heading === undefined ? {} : { heading }), ...(subtext === undefined ? {} : { subtext }) };
}

export function categoryWriteError(error: { code?: string } | null, fallback: string) {
  if (error?.code === "PGRST204") return Response.json({ error: "Headings aren't set up in the database yet. Apply the category_copy migration first." }, { status: 503 });
  if (error?.code === "23505") return Response.json({ error: "Another category already uses that URL name." }, { status: 409 });
  if (error?.code === "23503") return Response.json({ error: "This category still has templates or subcategories. Move them first, or hide the category instead." }, { status: 409 });
  return Response.json({ error: fallback }, { status: 500 });
}

export function refreshCategoryCaches() {
  revalidateTag("templates", { expire: 0 });
}
