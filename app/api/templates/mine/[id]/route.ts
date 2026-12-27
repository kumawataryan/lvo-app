import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { canManageTemplate, canUserAddTemplates } from "@/lib/auth/permissions";
import { deleteDropboxFile } from "@/lib/dropbox/server";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { clearColoring, hasColoringCategory } from "@/lib/templates/coloring";
import { clearPreviews } from "@/lib/templates/previews";
import { getLetterPath, saveLetterPath } from "@/lib/templates/letter-printable";
import { savePagePicker } from "@/lib/templates/page-picker";
import { VIDEO_LINK_ERROR, parseVideoEmbedUrl } from "@/lib/templates/video-embed";
import { slugify } from "@/lib/templates/slug";
import { resolveTemplateSlug } from "@/lib/templates/slug-server";
import { renamePrintableToSlug } from "@/lib/templates/printable-name";
import { parseTemplateSpecs } from "@/lib/templates/specs";
import { parseAffiliateProductIds } from "@/lib/templates/affiliate";
import { parseSimilarTemplateIds } from "@/lib/templates/similar";

type UpdateTemplateBody = {
  title?: unknown;
  slug?: unknown;
  status?: unknown;
  description?: unknown;
  metaTitle?: unknown;
  metaDescription?: unknown;
  categoryIds?: unknown;
  minimumAge?: unknown;
  maximumAge?: unknown;
  durationMinutes?: unknown;
  difficulty?: unknown;
  videoUrl?: unknown;
  thumbnailPath?: unknown;
  printablePath?: unknown;
  isFree?: unknown;
  pagePicker?: unknown;
  letterPath?: unknown;
  gender?: unknown;
  galleryPaths?: unknown;
  supplies?: unknown;
  specs?: unknown;
  affiliateProductIds?: unknown;
  similarTemplateIds?: unknown;
  tags?: unknown;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DIFFICULTIES = new Set(["easy", "medium", "advanced"]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: templateId } = await params;
  if (!UUID_PATTERN.test(templateId)) return Response.json({ error: "Invalid template." }, { status: 400 });

  const authClient = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (!canUserAddTemplates(user)) return Response.json({ error: "You do not have permission to edit templates." }, { status: 403 });

  const supabase = createSupabaseServiceRoleClient();

  const { data: existing, error: existingError } = await supabase
    .from("templates")
    .select("id, created_by, slug, status, published_at, printable_path, thumbnail_path, gallery_images:template_gallery_images(storage_path)")
    .eq("id", templateId)
    .maybeSingle();
  if (existingError) return Response.json({ error: existingError.message }, { status: 500 });
  if (!existing || !canManageTemplate(user, existing.created_by)) return Response.json({ error: "Template not found." }, { status: 404 });

  let body: UpdateTemplateBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  // Omitted slug/status keep their current values; a provided slug is normalised and must not be empty.
  const requestedSlug = typeof body.slug === "string" ? slugify(body.slug.trim()) : "";
  const nextSlug = requestedSlug || existing.slug;
  const nextStatus = body.status === "draft" || body.status === "published" ? body.status : existing.status;
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const metaTitle = typeof body.metaTitle === "string" ? body.metaTitle.trim() : "";
  const metaDescription = typeof body.metaDescription === "string" ? body.metaDescription.trim() : "";
  if (metaTitle.length > 70) return Response.json({ error: "Keep the meta title under 70 characters." }, { status: 400 });
  if (metaDescription.length > 180) return Response.json({ error: "Keep the meta description under 180 characters." }, { status: 400 });
  const categoryIds = Array.isArray(body.categoryIds)
    ? [...new Set(body.categoryIds.filter((id): id is string => typeof id === "string"))].slice(0, 20)
    : [];
  const minimumAge = Number(body.minimumAge);
  const maximumAge = Number(body.maximumAge);
  const durationMinutes = Number(body.durationMinutes);
  const difficulty = typeof body.difficulty === "string" ? body.difficulty : "";
  const videoUrl = typeof body.videoUrl === "string" ? body.videoUrl.trim() : "";
  const thumbnailPath = typeof body.thumbnailPath === "string" ? body.thumbnailPath : "";
  const printablePath = typeof body.printablePath === "string" ? body.printablePath : "";
  const letterPath = typeof body.letterPath === "string" ? body.letterPath : "";
  const isFree = body.isFree === true;
  const pagePicker = body.pagePicker === true;
  const gender = body.gender === "boy" || body.gender === "girl" ? body.gender : null;
  const galleryPaths = Array.isArray(body.galleryPaths) ? body.galleryPaths.filter((path): path is string => typeof path === "string").slice(0, 30) : [];
  const supplies = Array.isArray(body.supplies)
    ? [...new Set(body.supplies.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean))].slice(0, 20)
    : [];
  const specs = parseTemplateSpecs(body.specs);
  const affiliateProductIds = parseAffiliateProductIds(body.affiliateProductIds);
  const similarTemplateIds = parseSimilarTemplateIds(body.similarTemplateIds, templateId);
  const tags = Array.isArray(body.tags)
    ? [...new Set(body.tags.filter((item): item is string => typeof item === "string").map((item) => item.trim().toLowerCase()).filter(Boolean))].slice(0, 20)
    : [];
  const dropboxOwnedPrefix = `/lvo-files/${user.id}/`;
  const mediaOwnedPrefix = `${user.id}/`;
  // Files this template already has stay valid whoever uploaded them: an admin also edits templates made by someone else.
  const savedMedia = new Set([existing.thumbnail_path, ...(existing.gallery_images ?? []).map((image) => image.storage_path)]);
  const isAllowedMediaPath = (path: string) => savedMedia.has(path) || path.startsWith(dropboxOwnedPrefix) || path.startsWith(mediaOwnedPrefix);

  if (!title || title.length > 120) return Response.json({ error: "Add a title under 120 characters." }, { status: 400 });
  if (typeof body.slug === "string" && body.slug.trim() && !requestedSlug) return Response.json({ error: "Enter a slug with letters or numbers." }, { status: 400 });
  if (description.length > 400) return Response.json({ error: "Keep the description under 400 characters." }, { status: 400 });
  if (!categoryIds.length || categoryIds.some((id) => !UUID_PATTERN.test(id))) return Response.json({ error: "Choose at least one category." }, { status: 400 });
  if (!Number.isInteger(minimumAge) || !Number.isInteger(maximumAge) || minimumAge < 0 || maximumAge > 16 || minimumAge > maximumAge) {
    return Response.json({ error: "Enter a valid age range from 0 to 16." }, { status: 400 });
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440) return Response.json({ error: "Enter a valid duration." }, { status: 400 });
  if (!DIFFICULTIES.has(difficulty)) return Response.json({ error: "Choose a difficulty." }, { status: 400 });
  if (!videoUrl && !thumbnailPath && !galleryPaths.length) return Response.json({ error: "Add a template video or a featured image." }, { status: 400 });
  if (videoUrl && !parseVideoEmbedUrl(videoUrl)) return Response.json({ error: VIDEO_LINK_ERROR }, { status: 400 });
  if (thumbnailPath && !isAllowedMediaPath(thumbnailPath)) return Response.json({ error: "Upload a featured image." }, { status: 400 });
  if (!printablePath || (printablePath !== existing.printable_path && !printablePath.startsWith(dropboxOwnedPrefix))) return Response.json({ error: "Upload a printable PDF." }, { status: 400 });
  // The US Letter file is the one already saved, or one this person just uploaded.
  const existingLetterPath = await getLetterPath(templateId);
  if (letterPath && letterPath !== existingLetterPath && !letterPath.startsWith(dropboxOwnedPrefix)) return Response.json({ error: "Upload the US Letter file again." }, { status: 400 });
  if (galleryPaths.some((path) => !isAllowedMediaPath(path))) return Response.json({ error: "Invalid gallery file." }, { status: 400 });

  // Independent checks run together to keep saving fast.
  const [{ data: validCategories, error: categoriesError }, slugCheck] = await Promise.all([
    supabase.from("template_categories").select("id").in("id", categoryIds).eq("is_active", true),
    nextSlug !== existing.slug ? resolveTemplateSlug(nextSlug, templateId).catch(() => null) : Promise.resolve(null),
  ]);
  if (categoriesError || (validCategories ?? []).length !== categoryIds.length) {
    return Response.json({ error: "Choose valid categories." }, { status: 400 });
  }
  if (slugCheck && !slugCheck.available) {
    return Response.json({ error: "That slug is already used by another template.", suggestion: slugCheck.suggestion }, { status: 409 });
  }

  const { error: updateError } = await supabase.from("templates").update({
    title,
    slug: nextSlug,
    status: nextStatus,
    // Keep the first publish time so re-publishing or drafting doesn't reshuffle the template's date.
    published_at: nextStatus === "published" ? (existing.published_at ?? new Date().toISOString()) : existing.published_at,
    short_description: description,
    meta_title: metaTitle || null,
    meta_description: metaDescription || null,
    duration_minutes: durationMinutes,
    difficulty,
    minimum_age: minimumAge,
    maximum_age: maximumAge,
    video_embed_url: videoUrl || null,
    printable_path: printablePath,
    is_free: isFree,
    gender,
    thumbnail_path: thumbnailPath || galleryPaths[0] || null,
  }).eq("id", templateId);
  if (updateError?.code === "23505") {
    const suggestion = await resolveTemplateSlug(nextSlug, templateId).then((result) => result.suggestion).catch(() => undefined);
    return Response.json({ error: "That slug is already used by another template.", suggestion }, { status: 409 });
  }
  if (updateError) return Response.json({ error: updateError.message }, { status: 400 });

  try {
    await Promise.all([
      savePagePicker(templateId, pagePicker),
      letterPath === (existingLetterPath ?? "") ? Promise.resolve() : saveLetterPath(templateId, letterPath || null),
      (async () => {
      const { error: deleteCategoriesError } = await supabase.from("template_category_assignments").delete().eq("template_id", templateId);
      if (deleteCategoriesError) throw deleteCategoriesError;
      const { error: categoryLinksError } = await supabase.from("template_category_assignments").insert(
        categoryIds.map((categoryId, index) => ({
          template_id: templateId,
          category_id: categoryId,
          is_primary: index === 0,
          sort_order: index * 10,
        })),
      );
      if (categoryLinksError) throw categoryLinksError;
      })(),
      (async () => {
      const { error: deleteGalleryError } = await supabase.from("template_gallery_images").delete().eq("template_id", templateId);
      if (deleteGalleryError) throw deleteGalleryError;
      if (galleryPaths.length) {
        const { error } = await supabase.from("template_gallery_images").insert(
          galleryPaths.map((storagePath, index) => ({
            template_id: templateId,
            storage_path: storagePath,
            alt_text: `${title} image ${index + 1}`,
            sort_order: (index + 1) * 10,
          })),
        );
        if (error) throw error;
      }
      })(),
      (async () => {
      const { error: deleteSuppliesError } = await supabase.from("template_supplies").delete().eq("template_id", templateId);
      if (deleteSuppliesError) throw deleteSuppliesError;
      if (supplies.length) {
        // Insert any new supply names (existing ones are skipped), then read back all their ids.
        const { error: upsertError } = await supabase.from("supplies").upsert(supplies.map((name) => ({ name })), { onConflict: "name", ignoreDuplicates: true });
        if (upsertError) throw upsertError;
        const { data: allSupplies, error: suppliesError } = await supabase.from("supplies").select("id, name").in("name", supplies);
        if (suppliesError) throw suppliesError;
        const byName = new Map((allSupplies ?? []).map((item) => [item.name, item.id]));
        const links = supplies.flatMap((name, index) => {
          const supplyId = byName.get(name);
          return supplyId ? [{ template_id: templateId, supply_id: supplyId, sort_order: (index + 1) * 10 }] : [];
        });
        if (links.length) {
          const { error } = await supabase.from("template_supplies").insert(links);
          if (error) throw error;
        }
      }
      })(),
      (async () => {
      const { error: deleteSimilarError } = await supabase.from("template_similar").delete().eq("template_id", templateId);
      if (deleteSimilarError) throw deleteSimilarError;
      if (similarTemplateIds.length) {
        const { error } = await supabase.from("template_similar").insert(
          similarTemplateIds.map((similarId, index) => ({ template_id: templateId, similar_template_id: similarId, sort_order: (index + 1) * 10 })),
        );
        if (error) throw error;
      }
      })(),
      (async () => {
      const { error: deleteAffiliateError } = await supabase.from("template_affiliate_products").delete().eq("template_id", templateId);
      if (deleteAffiliateError) throw deleteAffiliateError;
      if (affiliateProductIds.length) {
        const { error } = await supabase.from("template_affiliate_products").insert(
          affiliateProductIds.map((affiliateProductId, index) => ({ template_id: templateId, affiliate_product_id: affiliateProductId, sort_order: (index + 1) * 10 })),
        );
        if (error) throw error;
      }
      })(),
      (async () => {
      const { error: deleteSpecsError } = await supabase.from("template_specs").delete().eq("template_id", templateId);
      if (deleteSpecsError) throw deleteSpecsError;
      if (specs.length) {
        const { error } = await supabase.from("template_specs").insert(
          specs.map((spec, index) => ({ template_id: templateId, label: spec.label, value: spec.value, sort_order: (index + 1) * 10 })),
        );
        if (error) throw error;
      }
      })(),
      (async () => {
      const { error: deleteTagsError } = await supabase.from("template_tag_assignments").delete().eq("template_id", templateId);
      if (deleteTagsError) throw deleteTagsError;
      if (tags.length) {
        const tagRows = tags.map((name) => ({ name, slug: slugify(name) })).filter(({ slug }) => slug);
        const { error: tagUpsertError } = await supabase.from("template_tags").upsert(tagRows, { onConflict: "slug", ignoreDuplicates: true });
        if (tagUpsertError) throw tagUpsertError;
        const { data: savedTags, error: tagsError } = await supabase.from("template_tags").select("id, slug").in("slug", tagRows.map(({ slug }) => slug));
        if (tagsError) throw tagsError;
        const { error: tagLinksError } = await supabase.from("template_tag_assignments").insert(
          (savedTags ?? []).map((tag) => ({ template_id: templateId, tag_id: tag.id })),
        );
        if (tagLinksError) throw tagLinksError;
      }
      })(),
    ]);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not save template details." }, { status: 400 });
  }

  revalidateTag("templates", { expire: 0 });
  // Another file has other pages. The form then draws the new ones.
  const newFile = printablePath !== existing.printable_path;
  if (newFile) await clearPreviews(templateId);
  // Nor can the old pages be colored online any more, or those of a craft that has left the Coloring category.
  await (async () => { if (newFile || !(await hasColoringCategory(templateId))) await clearColoring(templateId); })().catch((error: unknown) => console.error("Unable to check the coloring pages", { templateId, error }));
  // Keep the stored printable named after the slug (also renames older "printable.pdf" files) after responding.
  after(() => renamePrintableToSlug(templateId, printablePath, nextSlug));
  return Response.json({ id: templateId, slug: nextSlug }, { status: 200 });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: templateId } = await params;
  if (!UUID_PATTERN.test(templateId)) return Response.json({ error: "Invalid template." }, { status: 400 });

  const authClient = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (!canUserAddTemplates(user)) return Response.json({ error: "You do not have permission to delete templates." }, { status: 403 });

  const supabase = createSupabaseServiceRoleClient();

  const { data: existing, error: existingError } = await supabase
    .from("templates")
    .select("id, created_by, printable_path, thumbnail_path, gallery_images:template_gallery_images(storage_path)")
    .eq("id", templateId)
    .maybeSingle();
  if (existingError) return Response.json({ error: existingError.message }, { status: 500 });
  if (!existing || !canManageTemplate(user, existing.created_by)) return Response.json({ error: "Template not found." }, { status: 404 });

  const letterPath = await getLetterPath(templateId);
  await clearPreviews(templateId);
  await clearColoring(templateId).catch((error: unknown) => console.error("Unable to remove the coloring pages", { templateId, error }));
  const { error: deleteError } = await supabase.from("templates").delete().eq("id", templateId);
  if (deleteError) return Response.json({ error: deleteError.message }, { status: 400 });

  const dropboxPaths: string[] = [];
  const supabasePaths: string[] = [];
  const trackPath = (path: string | null | undefined) => {
    if (!path) return;
    if (path.startsWith("/lvo-files/")) dropboxPaths.push(path);
    else supabasePaths.push(path);
  };
  trackPath(existing.printable_path);
  trackPath(letterPath);
  trackPath(existing.thumbnail_path);
  for (const image of existing.gallery_images ?? []) trackPath(image.storage_path);

  await Promise.all([
    Promise.allSettled(dropboxPaths.map(deleteDropboxFile)),
    supabasePaths.length ? supabase.storage.from("template-media").remove(supabasePaths) : Promise.resolve(),
  ]).catch(() => undefined);

  revalidateTag("templates", { expire: 0 });
  return Response.json({ ok: true });
}
