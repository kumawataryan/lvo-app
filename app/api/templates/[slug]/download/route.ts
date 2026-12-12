import { hasActiveSubscription } from "@/lib/payments/repository";
import { getDownloadQuota, spendFreeDownload } from "@/lib/downloads/quota";
import type { DownloadQuota } from "@/lib/downloads/quota-shared";
import { hasDownloaded, recordDownload } from "@/lib/trials/server";
import { countTemplateDownload } from "@/lib/templates/downloads";
import { getDropboxTemporaryLink } from "@/lib/dropbox/server";
import { createSupabaseAuthServerClient, createSupabaseServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const SIGNED_URL_TTL_SECONDS = 60;

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const publicClient = createSupabaseServerClient();
  const { data: template, error } = await publicClient
    .from("templates")
    .select("id, printable_path, is_free")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) return Response.json({ error: "Unable to load template." }, { status: 500 });
  if (!template?.printable_path) return Response.json({ error: "Printable not available yet." }, { status: 404 });

  const supabase = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Please sign in to download." }, { status: 401 });

  // Subscribers download everything without limit. Free accounts only get the templates marked free, a few a day.
  const subscribed = await hasActiveSubscription(supabase, user.id).catch(() => false);
  let quota: DownloadQuota | null = null;
  if (!subscribed) {
    if (!template.is_free) return Response.json({ error: "Subscribe to download printables." }, { status: 403 });
    if (await hasDownloaded(user.id, template.id)) {
      // A craft they already have: getting it again, on any day, does not use one of today's free downloads.
      quota = await getDownloadQuota(user.id);
    } else {
      // If the day's count cannot be checked, the free template is still given.
      const use = await spendFreeDownload(user.id, template.id);
      if (use && !use.allowed) return Response.json({ error: `You’ve used today’s ${use.quota.limit} free downloads.`, limitReached: true, quota: use.quota }, { status: 429 });
      quota = use?.quota ?? null;
    }
  }

  // Kept in the person's download history (their Downloads list), once the download is allowed.
  await Promise.all([recordDownload(user.id, template.id), countTemplateDownload(template.id)]);

  const extension = template.printable_path.split(".").pop()?.toLowerCase() || "pdf";
  const filename = `${slug}-template.${extension}`;

  if (template.printable_path.startsWith("/lvo-files/")) {
    try {
      const { link } = await getDropboxTemporaryLink(template.printable_path);
      return Response.json({ url: link, filename, quota, templateId: template.id });
    } catch (dropboxError) {
      console.error("Failed to create Dropbox printable link", dropboxError);
      return Response.json({ error: "Unable to generate download link." }, { status: 500 });
    }
  }

  const serviceClient = createSupabaseServiceRoleClient();
  const { data: signed, error: signError } = await serviceClient.storage
    .from("template-printables")
    .createSignedUrl(template.printable_path, SIGNED_URL_TTL_SECONDS, { download: filename });

  if (signError || !signed) {
    console.error("Failed to sign printable URL", signError);
    return Response.json({ error: "Unable to generate download link." }, { status: 500 });
  }

  return Response.json({ url: signed.signedUrl, filename, quota, templateId: template.id });
}
