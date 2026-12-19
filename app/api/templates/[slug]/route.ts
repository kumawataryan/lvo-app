import { apiTranslator } from "@/i18n/api";
import { localizeContent } from "@/lib/content/localize";
import { takeContentLang } from "@/lib/content/lang-param";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getPublishedTemplateBySlug } from "@/lib/templates/repository";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Templates backend is not configured." }, { status: 503 });
  }

  const t = apiTranslator(request, "api");
  const { slug } = await params;
  const locale = takeContentLang(new URL(request.url).searchParams);
  if (!locale) return Response.json({ error: t("invalidTemplateSlug") }, { status: 400 });
  if (!slugPattern.test(slug)) {
    return Response.json({ error: t("invalidTemplateSlug") }, { status: 400 });
  }

  try {
    const template = await getPublishedTemplateBySlug(slug);
    if (!template) return Response.json({ error: t("templateNotFound") }, { status: 404 });
    return Response.json({ data: localizeContent(template, locale) }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" } });
  } catch (error) {
    console.error("Failed to load template", error);
    return Response.json({ error: t("loadTemplateFailed") }, { status: 500 });
  }
}
