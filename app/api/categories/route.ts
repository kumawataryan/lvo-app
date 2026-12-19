import { localizeContent } from "@/lib/content/localize";
import { takeContentLang } from "@/lib/content/lang-param";
import { getCachedCategories, getCategoryCovers } from "@/lib/templates/cached";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { DEFAULT_TEMPLATE_CATEGORIES } from "@/lib/templates/types";

// Runs per request rather than at build time; the CDN shares the answer.
export const dynamic = "force-dynamic";

// Visible categories and their subcategories (with parentId), and the pictures of each main one, for the categories menu and modal.
export async function GET(request: Request) {
  const locale = takeContentLang(new URL(request.url).searchParams);
  if (!locale) return Response.json({ error: "Unknown language." }, { status: 400 });
  const [categories, covers] = isSupabaseConfigured() ? await Promise.all([getCachedCategories(), getCategoryCovers()]) : [DEFAULT_TEMPLATE_CATEGORIES, {}];
  return Response.json({ data: localizeContent(categories, locale), covers }, { headers: { "Cache-Control": categories.length ? "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" : "no-store" } });
}
