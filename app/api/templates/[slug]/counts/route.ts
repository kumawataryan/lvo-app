import { apiTranslator } from "@/i18n/api";
import { getTemplateCounts } from "@/lib/templates/counts";

// How often a craft was liked, shared, saved, and downloaded or printed. The same for everyone, so it is kept for a minute
// instead of being counted again for each visitor.
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const t = apiTranslator(request, "api");
  const { slug } = await params;
  try {
    const counts = await getTemplateCounts(slug);
    if (!counts) return Response.json({ error: t("craftNotFound") }, { status: 404 });
    return Response.json(counts, { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300" } });
  } catch (error) {
    console.error("Unable to load craft counts", error);
    return Response.json({ error: t("loadCountsFailed") }, { status: 500 });
  }
}
