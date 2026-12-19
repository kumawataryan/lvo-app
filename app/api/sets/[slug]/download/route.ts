import { apiTranslator } from "@/i18n/api";
import { getDropboxTemporaryLink } from "@/lib/dropbox/server";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { getSetPrintable } from "@/lib/sets/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// A short-lived link to the combined file of a whole set. Subscribers only.
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const t = apiTranslator(request, "api");
  const { slug } = await params;
  const set = await getSetPrintable(slug);
  if (!set?.printable_path) return Response.json({ error: t("setNotReady") }, { status: 404 });

  const supabase = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: t("signInToDownload") }, { status: 401 });
  const subscribed = await hasActiveSubscription(supabase, user.id).catch(() => false);
  if (!subscribed) return Response.json({ error: t("setsForSubscribers"), subscribersOnly: true }, { status: 403 });

  try {
    const { link } = await getDropboxTemporaryLink(set.printable_path);
    const extension = set.printable_path.split(".").pop()?.toLowerCase() || "pdf";
    return Response.json({ url: link, filename: `${set.slug}-full-set.${extension}` });
  } catch (error) {
    console.error("Failed to create the set download link", error);
    return Response.json({ error: t("downloadLinkFailed") }, { status: 500 });
  }
}
