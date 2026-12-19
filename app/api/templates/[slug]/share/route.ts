import { apiTranslator } from "@/i18n/api";
import { recordShare } from "@/lib/templates/counts";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// Someone copied a craft's link or sent it to an app. Signed-out people count too.
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const t = apiTranslator(request, "api");
  const { slug } = await params;
  try {
    const supabase = await createSupabaseAuthServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const person = user ? `user:${user.id}` : address ? `address:${address}` : null;
    // Nothing to tell people apart by: not counted, so the number stays honest.
    if (!person) return Response.json({ counted: false });
    const counted = await recordShare(slug, person);
    if (counted === null) return Response.json({ error: t("craftNotFound") }, { status: 404 });
    return Response.json({ counted });
  } catch (error) {
    console.error("Unable to count a share", error);
    return Response.json({ error: t("countShareFailed") }, { status: 500 });
  }
}
