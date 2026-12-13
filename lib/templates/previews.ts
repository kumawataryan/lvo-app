import "server-only";

import { randomUUID } from "node:crypto";
import { revalidateTag, unstable_cache } from "next/cache";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import type { SheetPreviews } from "@/lib/templates/previews-shared";
import { publicMediaUrl } from "@/lib/templates/repository";

// Read apart from a template's other fields, so templates keep loading on a database that does not have the table yet
// (migration 202612130007).

const TAG = "template-previews";
const bucket = () => createSupabaseServiceRoleClient().storage.from("template-media");

async function readPaths(templateId: string) {
  const { data, error } = await createSupabaseServiceRoleClient().from("template_previews").select("images, page_count").eq("template_id", templateId).maybeSingle();
  if (error) throw new Error(`Unable to load page previews: ${error.message}`);
  return data as { images: string[]; page_count: number } | null;
}

const load = unstable_cache(async (templateId: string): Promise<SheetPreviews | null> => {
  const row = await readPaths(templateId);
  return row ? { images: row.images.flatMap((path) => publicMediaUrl(path) ?? []), pageCount: row.page_count } : null;
}, ["template-previews-v1"], { revalidate: 86400, tags: [TAG] });

/** The page pictures of one craft, or null when it has none. */
export const getSheetPreviews = (templateId: string) => load(templateId).catch(() => null);

/** Every craft that has previews. Throws when that cannot be read, so nobody is told to make them all again. */
export async function listPreviewedIds() {
  const { data, error } = await createSupabaseServiceRoleClient().from("template_previews").select("template_id");
  if (error) throw new Error(`Unable to list page previews: ${error.message}`);
  return new Set(data.map((row) => row.template_id as string));
}

/** Stores new pictures for a craft in place of its old ones. The caller has checked that this person may edit it. */
export async function savePreviews(templateId: string, pictures: ArrayBuffer[], pageCount: number) {
  const old = await readPaths(templateId);
  // A new name each time, so no browser or CDN shows the old pictures.
  const set = randomUUID();
  const paths = pictures.map((_, index) => `previews/${templateId}/${set}-${index + 1}.jpg`);
  try {
    await Promise.all(pictures.map(async (picture, index) => {
      const { error } = await bucket().upload(paths[index], picture, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw new Error(`Unable to store a page preview: ${error.message}`);
    }));
    const { error } = await createSupabaseServiceRoleClient()
      .from("template_previews")
      .upsert({ template_id: templateId, images: paths, page_count: pageCount, updated_at: new Date().toISOString() });
    if (error) throw new Error(`Unable to save page previews: ${error.message}`);
  } catch (error) {
    await bucket().remove(paths);
    throw error;
  }
  if (old?.images.length) await bucket().remove(old.images);
  revalidateTag(TAG, { expire: 0 });
}

/** Takes a craft's pictures away: its printable was replaced, or the craft is deleted. Failures only log. */
export async function clearPreviews(templateId: string) {
  try {
    const old = await readPaths(templateId);
    if (!old) return;
    const { error } = await createSupabaseServiceRoleClient().from("template_previews").delete().eq("template_id", templateId);
    if (error) throw new Error(error.message);
    await bucket().remove(old.images);
    revalidateTag(TAG, { expire: 0 });
  } catch (error) {
    console.error("Unable to clear page previews", { templateId, error });
  }
}
