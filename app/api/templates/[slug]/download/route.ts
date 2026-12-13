import { hasActiveSubscription } from "@/lib/payments/repository";
import { getDownloadQuota, spendFreeDownload, spendPlanDownload } from "@/lib/downloads/quota";
import type { DownloadQuota, PlanDay } from "@/lib/downloads/quota-shared";
import { isTemplateAdmin } from "@/lib/auth/permissions";
import { hasDownloaded, recordDownload } from "@/lib/trials/server";
import { countTemplateDownload } from "@/lib/templates/downloads";
import { getLetterPath } from "@/lib/templates/letter-printable";
import { usesPagePicker } from "@/lib/templates/page-picker";
import type { PaperSize } from "@/lib/paper-size";
import { getDropboxTemporaryLink } from "@/lib/dropbox/server";
import { createSupabaseAuthServerClient, createSupabaseServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const SIGNED_URL_TTL_SECONDS = 60;

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // The Print buttons ask with ?for=print, only so the craft’s page can count prints and downloads apart.
  const query = new URL(request.url).searchParams;
  const forPrint = query.get("for") === "print";
  // The paper this person prints on. Crafts without a US Letter file give their A4 one.
  const wantsLetter = query.get("size") === "letter";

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

  // Subscribers download everything, up to a daily number of premium and of free crafts (admins have no limit).
  // Free accounts only get the templates marked free, a few a day.
  const subscribed = await hasActiveSubscription(supabase, user.id).catch(() => false);
  let quota: DownloadQuota | null = null;
  let planDay: PlanDay | null = null;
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
  } else if (!isTemplateAdmin(user)) {
    // As above: if the count cannot be checked, the craft is still given.
    const use = await spendPlanDownload(user.id, template.id);
    if (use && !use.allowed) return Response.json({ error: "That’s all for today. You can download more tomorrow.", limitReached: true, planDay: use.day }, { status: 429 });
    planDay = use?.day ?? null;
  }

  const letterPath = wantsLetter ? await getLetterPath(template.id) : null;
  const printablePath = letterPath ?? template.printable_path;
  const paperSize: PaperSize = letterPath ? "letter" : "a4";

  // Kept in the person's download history (their Downloads list), once the download is allowed.
  // `pagePicker`: every Print button shows the pages of this file first, whichever page it is on.
  const [pagePicker] = await Promise.all([usesPagePicker(template.id), recordDownload(user.id, template.id), countTemplateDownload(template.id, forPrint ? "print" : "download", paperSize)]);

  const extension = printablePath.split(".").pop()?.toLowerCase() || "pdf";
  const filename = `${slug}-template${paperSize === "letter" ? "-letter" : ""}.${extension}`;

  if (printablePath.startsWith("/lvo-files/")) {
    try {
      const { link } = await getDropboxTemporaryLink(printablePath);
      return Response.json({ url: link, filename, quota, planDay, templateId: template.id, pagePicker, paperSize });
    } catch (dropboxError) {
      console.error("Failed to create Dropbox printable link", dropboxError);
      return Response.json({ error: "Unable to generate download link." }, { status: 500 });
    }
  }

  const serviceClient = createSupabaseServiceRoleClient();
  const { data: signed, error: signError } = await serviceClient.storage
    .from("template-printables")
    .createSignedUrl(printablePath, SIGNED_URL_TTL_SECONDS, { download: filename });

  if (signError || !signed) {
    console.error("Failed to sign printable URL", signError);
    return Response.json({ error: "Unable to generate download link." }, { status: 500 });
  }

  return Response.json({ url: signed.signedUrl, filename, quota, planDay, templateId: template.id, pagePicker, paperSize });
}
