import { canManageTemplate, canUserAddTemplates } from "@/lib/auth/permissions";
import { getDropboxTemporaryLink } from "@/lib/dropbox/server";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { savePreviews } from "@/lib/templates/previews";
import { MAX_PREVIEW_BYTES, MAX_PREVIEW_PAGES } from "@/lib/templates/previews-shared";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The craft, when this person may edit it; otherwise the answer to send. */
async function editable(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) return Response.json({ error: "Invalid template." }, { status: 400 });
  const { data: { user } } = await (await createSupabaseAuthServerClient()).auth.getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (!canUserAddTemplates(user)) return Response.json({ error: "You do not have permission to edit templates." }, { status: 403 });
  const { data, error } = await createSupabaseServiceRoleClient().from("templates").select("id, created_by, printable_path").eq("id", id).maybeSingle();
  if (error) return Response.json({ error: "Unable to load template." }, { status: 500 });
  if (!data || !canManageTemplate(user, data.created_by)) return Response.json({ error: "Template not found." }, { status: 404 });
  return data as { id: string; created_by: string | null; printable_path: string | null };
}

// A short-lived link to the printable, for drawing its pages. Not a download: nothing is counted.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const template = await editable(params);
  if (template instanceof Response) return template;
  if (!template.printable_path) return Response.json({ error: "This craft has no printable." }, { status: 404 });
  try {
    if (template.printable_path.startsWith("/lvo-files/")) return Response.json({ url: (await getDropboxTemporaryLink(template.printable_path)).link });
    const { data, error } = await createSupabaseServiceRoleClient().storage.from("template-printables").createSignedUrl(template.printable_path, 300);
    if (error) throw error;
    return Response.json({ url: data.signedUrl });
  } catch (error) {
    console.error("Unable to open a printable for its previews", error);
    return Response.json({ error: "Unable to open the printable." }, { status: 500 });
  }
}

// The pictures, drawn in the editor's browser (lib/templates/make-previews.ts).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const template = await editable(params);
  if (template instanceof Response) return template;
  const form = await request.formData().catch(() => null);
  const pageCount = Number(form?.get("pageCount"));
  const files = (form?.getAll("page") ?? []).filter((item): item is File => item instanceof File);
  if (!files.length || files.length > MAX_PREVIEW_PAGES || !Number.isInteger(pageCount) || pageCount < files.length || files.some((file) => file.size > MAX_PREVIEW_BYTES)) {
    return Response.json({ error: "These pictures can’t be used." }, { status: 400 });
  }
  const pictures = await Promise.all(files.map((file) => file.arrayBuffer()));
  // Every JPEG starts with these bytes, whatever the file claims to be.
  if (pictures.some((picture) => { const start = new Uint8Array(picture, 0, Math.min(3, picture.byteLength)); return start[0] !== 0xff || start[1] !== 0xd8 || start[2] !== 0xff; })) {
    return Response.json({ error: "These pictures can’t be used." }, { status: 400 });
  }
  try {
    await savePreviews(template.id, pictures, pageCount);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Unable to save page previews", error);
    return Response.json({ error: "Couldn’t save the page previews." }, { status: 500 });
  }
}
