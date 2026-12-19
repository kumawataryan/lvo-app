import { apiTranslator } from "@/i18n/api";
import { localizeContent } from "@/lib/content/localize";
import { takeContentLang } from "@/lib/content/lang-param";
import { listRelatedTemplates } from "@/lib/templates/cached";

// Cards under a template. Loaded by the browser after the page shows, and shared by everyone through the CDN.
export async function GET(request: Request) {
  const t = apiTranslator(request, "api");
  const params = new URL(request.url).searchParams;
  const locale = takeContentLang(params);
  const slug = params.get("slug") ?? "";
  if (!locale || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 90 || [...params.keys()].length !== 1) return Response.json({ error: t("invalidTemplate") }, { status: 400 });
  try {
    const data = await listRelatedTemplates(slug);
    if (!data) return Response.json({ error: t("templateNotFound") }, { status: 404 });
    return Response.json({ data: localizeContent(data, locale) }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=3600" } });
  } catch (error) {
    console.error("Failed to load related templates", error);
    return Response.json({ error: t("loadRelatedFailed") }, { status: 500 });
  }
}
