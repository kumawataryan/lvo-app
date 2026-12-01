import { getCachedCategories } from "@/lib/templates/cached";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { DEFAULT_TEMPLATE_CATEGORIES } from "@/lib/templates/types";

// Runs per request rather than at build time; the CDN shares the answer.
export const dynamic = "force-dynamic";

// Visible categories and their subcategories (with parentId), for the categories modal.
export async function GET() {
  const categories = isSupabaseConfigured() ? await getCachedCategories() : DEFAULT_TEMPLATE_CATEGORIES;
  return Response.json({ data: categories }, { headers: { "Cache-Control": categories.length ? "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" : "no-store" } });
}
