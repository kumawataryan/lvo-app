import { apiTranslator } from "@/i18n/api";
import { localizeContent } from "@/lib/content/localize";
import { takeContentLang } from "@/lib/content/lang-param";
import { getCachedSet, getCachedSets, getSetForTemplate } from "@/lib/sets/server";

const headers = { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" };

// Published sets as cards. With `?template=<slug>` it answers instead with the one set to show beside that
// craft (`?set=<slug>` says which one the visitor came from), or null when the craft is in no set.
// With `?slug=<slug>` it answers with that one set and all of its crafts, for the set sheet.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const t = apiTranslator(request, "api");
  const locale = takeContentLang(params);
  if (!locale) return Response.json({ error: t("loadSetsFailed") }, { status: 400 });
  const template = params.get("template");
  const slug = params.get("slug");
  try {
    if (slug) return Response.json({ set: localizeContent(await getCachedSet(slug.slice(0, 200)), locale) }, { headers });
    if (template) return Response.json({ set: localizeContent(await getSetForTemplate(template.slice(0, 200), params.get("set")?.slice(0, 200)), locale) }, { headers });
    return Response.json({ sets: localizeContent(await getCachedSets(), locale) }, { headers });
  } catch (error) {
    console.error("Unable to load sets", error);
    return Response.json({ error: t("loadSetsFailed") }, { status: 500 });
  }
}
