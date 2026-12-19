import { apiTranslator } from "@/i18n/api";
import { localizeContent } from "@/lib/content/localize";
import { takeContentLang } from "@/lib/content/lang-param";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { listTemplatePage, searchTemplates } from "@/lib/templates/cached";
import { parseTemplateQuery } from "@/lib/templates/page-query";

// The CDN answers repeats for 5 minutes, then refreshes in the background, so most requests never run this code.
const HEADERS = { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" };
const SEARCH_LIMITS = new Set(["8", "48"]);

// Lists: /api/templates?category=diy&sort=new&offset=24. Search: /api/templates?search=crown&limit=8.
export async function GET(request: Request) {
  if (!isSupabaseConfigured()) return Response.json({ error: "Templates backend is not configured." }, { status: 503 });
  const params = new URL(request.url).searchParams;
  const t = apiTranslator(request, "api");
  const locale = takeContentLang(params);
  if (!locale) return Response.json({ error: t("invalidFilters") }, { status: 400 });
  try {
    const search = params.get("search");
    if (search !== null) {
      const limit = params.get("limit") ?? "48";
      const term = search.trim().toLowerCase().replace(/\s+/g, " ");
      if (!term || term.length > 80 || !SEARCH_LIMITS.has(limit) || [...params.keys()].some((key) => key !== "search" && key !== "limit")) return Response.json({ error: t("invalidSearch") }, { status: 400 });
      return Response.json({ data: localizeContent(await searchTemplates(term, Number(limit)), locale) }, { headers: HEADERS });
    }
    const parsed = parseTemplateQuery(params);
    if (!parsed) return Response.json({ error: t("invalidFilters") }, { status: 400 });
    return Response.json(localizeContent(await listTemplatePage(parsed.query, parsed.offset), locale), { headers: HEADERS });
  } catch (error) {
    console.error("Failed to list templates", error);
    return Response.json({ error: t("loadTemplatesFailed") }, { status: 500 });
  }
}
