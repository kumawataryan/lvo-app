import { isMissingTable, MISSING_TABLE_MESSAGE, requireRedirectAdmin } from "@/lib/templates/redirect-admin";
import { slugify } from "@/lib/templates/slug";

// Accepts a bare slug, a path like /t/slug, or a full URL pasted from the browser.
function toSlug(value: unknown) {
  if (typeof value !== "string") return "";
  const path = value.trim().replace(/^https?:\/\/[^/]+/i, "").replace(/[?#].*$/, "").replace(/^\/?(t|templates|categories)\//, "");
  return slugify(path);
}

// Adds an old link by hand, e.g. for a page that was renamed before redirects were recorded automatically.
export async function POST(request: Request) {
  const auth = await requireRedirectAdmin();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => null)) as { kind?: unknown; oldSlug?: unknown; targetSlug?: unknown } | null;
  const kind = body?.kind === "category" ? "category" : body?.kind === "template" ? "template" : null;
  const oldSlug = toSlug(body?.oldSlug);
  const targetSlug = toSlug(body?.targetSlug);
  if (!kind) return Response.json({ error: "Choose a template or a category." }, { status: 400 });
  if (!oldSlug || !targetSlug) return Response.json({ error: "Enter both the old link and the page it should go to." }, { status: 400 });
  if (oldSlug === targetSlug) return Response.json({ error: "The old link and the new link are the same." }, { status: 400 });

  const table = kind === "template" ? "templates" : "template_categories";
  const [{ data: target }, { data: live }] = await Promise.all([
    auth.supabase.from(table).select("id").eq("slug", targetSlug).maybeSingle(),
    auth.supabase.from(table).select("id").eq("slug", oldSlug).maybeSingle(),
  ]);
  if (!target) return Response.json({ error: `No ${kind} uses the link "${targetSlug}".` }, { status: 400 });
  // A live page with this slug always wins, so the redirect would never be used.
  if (live) return Response.json({ error: `"${oldSlug}" is still the link of an existing ${kind}. Change that ${kind}'s link first.` }, { status: 409 });

  const column = kind === "template" ? "template_id" : "category_id";
  const { data: existing, error: lookupError } = await auth.supabase.from("slug_redirects").select("id").eq("old_slug", oldSlug).not(column, "is", null).maybeSingle();
  if (isMissingTable(lookupError)) return Response.json({ error: MISSING_TABLE_MESSAGE }, { status: 503 });
  if (existing) return Response.json({ error: `"${oldSlug}" already redirects somewhere. Remove that redirect first.` }, { status: 409 });

  const { error } = await auth.supabase.from("slug_redirects").insert({ old_slug: oldSlug, [column]: target.id });
  if (error) {
    console.error("Unable to add redirect", error);
    return Response.json({ error: "Could not add this redirect." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
