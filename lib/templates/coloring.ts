import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { COLORING_CATEGORY, isColoringCategory, type Coloring, type ColoringPage } from "@/lib/templates/coloring-shared";

// Crafts that can be colored on the site. Read and written apart from a craft's other fields, so everything else keeps
// working on a database that does not have the table and its bucket yet (migration 202612270001).

const TABLE = "template_coloring";
const bucket = () => createSupabaseServiceRoleClient().storage.from("coloring-pages");
type Row = { template_id: string; set_id: string; file_type: Coloring["type"]; pages: ColoringPage[] };
const toColoring = ({ set_id, file_type, pages }: Row): Coloring => ({ set: set_id, type: file_type, pages });

/** The table is not there: Postgres' own code, and the one of the API in front of it. */
const isMissing = (error: { code?: string }) => error.code === "42P01" || error.code === "PGRST205";
export const COLORING_NOT_READY = "The database isn’t ready for coloring pages yet (migration 202612270001).";

// Few crafts have it, so they are one small list. Saving a craft refreshes it (revalidateTag("templates")).
export const loadColoring = unstable_cache(async (): Promise<Record<string, Coloring>> => {
  const { data, error } = await createSupabaseServiceRoleClient().from(TABLE).select("template_id, set_id, file_type, pages");
  if (error && !isMissing(error)) throw new Error(`Unable to load the coloring pages: ${error.message}`);
  return Object.fromEntries(((data ?? []) as Row[]).map((row) => [row.template_id, toColoring(row)]));
}, ["template-coloring-v1"], { revalidate: 86400, tags: ["templates"] });

/** Every craft that can be colored, by its id. None when they can't be loaded: what asks for them can do without. */
export const listColoring = () => loadColoring().catch((error: unknown) => { console.error(error); return {} as Record<string, Coloring>; });
export const getColoring = async (templateId: string): Promise<Coloring | null> => (await listColoring())[templateId] ?? null;

/** For the edit form: always as it is now. */
export async function readColoring(templateId: string): Promise<Coloring | null> {
  const { data, error } = await createSupabaseServiceRoleClient().from(TABLE).select("template_id, set_id, file_type, pages").eq("template_id", templateId).maybeSingle();
  if (error && !isMissing(error)) console.error("Unable to read the coloring pages", error.message);
  return data ? toColoring(data as Row) : null;
}

/** Whether a craft's main category allows it. Throws when that can't be told, so no drawings are ever taken away for it. */
export async function hasColoringCategory(templateId: string) {
  const supabase = createSupabaseServiceRoleClient();
  const [categories, main] = await Promise.all([
    supabase.from("template_categories").select("id, slug, parent_id"),
    supabase.from("template_category_assignments").select("category_id").eq("template_id", templateId).eq("is_primary", true).limit(1).maybeSingle(),
  ]);
  if (categories.error || main.error) throw new Error(`Unable to check the category: ${(categories.error ?? main.error)?.message}`);
  // The category itself was renamed: that must not switch its crafts off.
  if (!categories.data.some(({ slug }) => slug === COLORING_CATEGORY)) throw new Error(`There is no category "${COLORING_CATEGORY}".`);
  return isColoringCategory(categories.data.map((row) => ({ id: row.id, slug: row.slug, parentId: row.parent_id })), main.data?.category_id);
}

/** Every file kept for a craft, in all its sets. */
async function filesOf(templateId: string) {
  const { data: sets, error } = await bucket().list(templateId, { limit: 1000 });
  if (error) throw new Error(error.message);
  const files = await Promise.all((sets ?? []).map(async ({ name }) => {
    const { data } = await bucket().list(`${templateId}/${name}`, { limit: 1000 });
    return (data ?? []).map((file) => `${templateId}/${name}/${file.name}`);
  }));
  return files.flat();
}

/** Stores one page of a new set. It is not shown before the whole set is saved. */
export async function storeColoringPage(templateId: string, set: string, type: Coloring["type"], page: number, drawing: ArrayBuffer, small: ArrayBuffer) {
  await Promise.all([[`${page}`, drawing] as const, [`${page}-small`, small] as const].map(async ([name, file]) => {
    const { error } = await bucket().upload(`${templateId}/${set}/${name}.${type}`, file, { contentType: `image/${type}`, cacheControl: "31536000", upsert: true });
    if (error) throw new Error(/bucket not found/i.test(error.message) ? COLORING_NOT_READY : `Unable to store a coloring page: ${error.message}`);
  }));
}

/** Makes a stored set the craft's drawings, in place of its old ones. False when a file of it is missing. */
export async function saveColoring(templateId: string, { set, type, pages }: Coloring) {
  const files = await filesOf(templateId);
  const wanted = new Set(pages.flatMap(({ page }) => [`${templateId}/${set}/${page}.${type}`, `${templateId}/${set}/${page}-small.${type}`]));
  if ([...wanted].some((path) => !files.includes(path))) return false;
  const { error } = await createSupabaseServiceRoleClient().from(TABLE).upsert({ template_id: templateId, set_id: set, file_type: type, pages, updated_at: new Date().toISOString() });
  if (error) throw new Error(isMissing(error) ? COLORING_NOT_READY : `Unable to save the coloring pages: ${error.message}`);
  revalidateTag("templates", { expire: 0 });
  const old = files.filter((path) => !wanted.has(path));
  if (old.length) await bucket().remove(old);
  return true;
}

/** Switches it off and takes the drawings away. */
export async function clearColoring(templateId: string) {
  const { data, error } = await createSupabaseServiceRoleClient().from(TABLE).delete().eq("template_id", templateId).select("template_id");
  if (error && !isMissing(error)) throw new Error(`Unable to switch the coloring off: ${error.message}`);
  if (!data?.length) return;
  revalidateTag("templates", { expire: 0 });
  // The craft is off already: files that stay behind are only untidy.
  await filesOf(templateId).then((files) => (files.length ? bucket().remove(files) : null)).catch((problem: unknown) => console.error("Unable to remove coloring pages", { templateId, problem }));
}

export async function openDrawing(path: string) {
  const { data, error } = await bucket().download(path);
  if (error) throw new Error(`Unable to open a coloring page: ${error.message}`);
  return data;
}
