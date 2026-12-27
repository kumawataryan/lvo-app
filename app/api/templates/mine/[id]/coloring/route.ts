import { canManageTemplate, canUserAddTemplates } from "@/lib/auth/permissions";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { COLORING_NOT_READY, clearColoring, hasColoringCategory, saveColoring, storeColoringPage } from "@/lib/templates/coloring";
import { MAX_COLORING_PAGES, MAX_DRAWING_BYTES, MAX_SMALL_BYTES, type ColoringPage } from "@/lib/templates/coloring-shared";

// The drawings of a craft that can be colored online. The admin's browser makes them from the printable
// (lib/templates/make-coloring.ts) and sends them one by one (POST), then says which belong together (PUT).

type Context = { params: Promise<{ id: string }> };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const refuse = (error: string, status = 400) => Response.json({ error }, { status });
const isWhole = (value: unknown, from: number, to: number): value is number => Number.isInteger(value) && (value as number) >= from && (value as number) <= to;

/** The craft's id, when this person may edit it; otherwise the answer to send. */
async function editable(params: Context["params"]) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) return refuse("Invalid template.");
  const { data: { user } } = await (await createSupabaseAuthServerClient()).auth.getUser();
  if (!user) return refuse("Please sign in again.", 401);
  if (!canUserAddTemplates(user)) return refuse("You do not have permission to edit templates.", 403);
  const { data, error } = await createSupabaseServiceRoleClient().from("templates").select("id, created_by").eq("id", id).maybeSingle();
  if (error) return refuse("Unable to load template.", 500);
  if (!data || !canManageTemplate(user, data.created_by)) return refuse("Template not found.", 404);
  return data.id as string;
}

const failed = (error: unknown) => {
  console.error(error);
  return refuse(error instanceof Error && error.message === COLORING_NOT_READY ? COLORING_NOT_READY : "Couldn’t save the coloring pages. Please try again.", 500);
};

/** What a picture really is, by its first bytes, whatever it claims to be. */
function typeOf(file: ArrayBuffer) {
  const start = new TextDecoder("latin1").decode(file.slice(0, 12));
  if (start.slice(1, 4) === "PNG") return "png" as const;
  return start.startsWith("RIFF") && start.endsWith("WEBP") ? ("webp" as const) : null;
}

export async function POST(request: Request, { params }: Context) {
  const id = await editable(params);
  if (id instanceof Response) return id;
  const form = await request.formData().catch(() => null);
  const set = String(form?.get("set")), page = Number(form?.get("page")), drawing = form?.get("drawing"), small = form?.get("small");
  if (!UUID_PATTERN.test(set) || !isWhole(page, 1, 9999) || !(drawing instanceof File) || !(small instanceof File) || drawing.size > MAX_DRAWING_BYTES || small.size > MAX_SMALL_BYTES) return refuse("This page can’t be used.");
  const files = await Promise.all([drawing.arrayBuffer(), small.arrayBuffer()]), type = typeOf(files[0]);
  if (!type || typeOf(files[1]) !== type) return refuse("This page can’t be used.");
  try {
    await storeColoringPage(id, set.toLowerCase(), type, page, files[0], files[1]);
    return Response.json({ type });
  } catch (error) { return failed(error); }
}

export async function PUT(request: Request, { params }: Context) {
  const id = await editable(params);
  if (id instanceof Response) return id;
  const body = (await request.json().catch(() => null)) as { set?: unknown; type?: unknown; pages?: unknown } | null;
  const { set, type } = body ?? {}, pages = (Array.isArray(body?.pages) ? body.pages : []) as ColoringPage[];
  const fine = pages.every((one) => isWhole(one?.page, 1, 9999) && isWhole(one.width, 1, 4096) && isWhole(one.height, 1, 4096)) && new Set(pages.map((one) => one?.page)).size === pages.length;
  if (typeof set !== "string" || !UUID_PATTERN.test(set) || (type !== "webp" && type !== "png") || !pages.length || pages.length > MAX_COLORING_PAGES || !fine) return refuse("These pages can’t be used.");
  try {
    if (!(await hasColoringCategory(id))) return refuse("Only templates with Coloring as their main category can be colored online.");
    const saved = await saveColoring(id, { set: set.toLowerCase(), type, pages: pages.map(({ page, width, height }) => ({ page, width, height })).sort((a, b) => a.page - b.page) });
    return saved ? Response.json({ ok: true }) : refuse("Some coloring pages did not arrive. Please try again.", 409);
  } catch (error) { return failed(error); }
}

export async function DELETE(_request: Request, { params }: Context) {
  const id = await editable(params);
  if (id instanceof Response) return id;
  try {
    await clearColoring(id);
    return Response.json({ ok: true });
  } catch (error) { return failed(error); }
}
