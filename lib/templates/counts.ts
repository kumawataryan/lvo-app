import "server-only";

import { createHmac } from "node:crypto";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import type { TemplateCounts } from "@/lib/templates/counts-shared";
import { getLetterPath } from "@/lib/templates/letter-printable";

async function publishedTemplate(slug: string) {
  const { data, error } = await createSupabaseServiceRoleClient()
    .from("templates")
    .select("id, download_count")
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(`Unable to load a craft: ${error.message}`);
  return data as { id: string; download_count: number | null } | null;
}

/** The real numbers for one craft, or null when there is no such craft. A number that cannot be read is null, not 0. */
export async function getTemplateCounts(slug: string): Promise<TemplateCounts | null> {
  const template = await publishedTemplate(slug);
  if (!template) return null;
  const supabase = createSupabaseServiceRoleClient();
  const rows = async (table: "template_likes" | "template_shares") => {
    const { count, error } = await supabase.from(table).select("template_id", { count: "exact", head: true }).eq("template_id", template.id);
    if (error) console.error(`Unable to count ${table}`, error);
    return error ? null : count;
  };
  // Counted from the collections that hold the craft, one per person: someone can keep it in several.
  const savers = async () => {
    const { data, error } = await supabase.from("template_collections").select("user_id, template_collection_items!inner(template_id)").eq("template_collection_items.template_id", template.id);
    if (error) console.error("Unable to count saves", error);
    return error ? null : new Set((data as Array<{ user_id: string }>).map((collection) => collection.user_id)).size;
  };
  const printed = async () => {
    const { count, error } = await supabase.from("template_download_events").select("id", { count: "exact" }).eq("template_id", template.id).eq("kind", "print").limit(1);
    // 42703: migration 202612130008 has not run yet, so prints are not known apart.
    if (error && error.code !== "42703") console.error("Unable to count prints", error);
    return error ? null : count;
  };
  // "We made it!": one per family, however many of their kids made it or how often.
  const makers = async () => {
    const { data, error } = await supabase.from("craft_completions").select("user_id, made_on").eq("template_id", template.id).limit(20000);
    // 42P01: migration 202612180001 has not run yet.
    if (error && error.code !== "42P01") console.error("Unable to count makers", error);
    if (error) return { made: null, madeThisWeek: null };
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
    const rows = data as Array<{ user_id: string; made_on: string }>;
    return { made: new Set(rows.map((row) => row.user_id)).size, madeThisWeek: new Set(rows.filter((row) => row.made_on >= weekAgo).map((row) => row.user_id)).size };
  };
  const [likes, shares, saves, prints, letterPath, made] = await Promise.all([rows("template_likes"), rows("template_shares"), savers(), printed(), getLetterPath(template.id), makers()]);
  // The stored total is downloads and prints together.
  const downloads = template.download_count === null ? null : Math.max(0, template.download_count - (prints ?? 0));
  return { id: template.id, likes, shares, saves, downloads, prints, letter: letterPath !== null, ...made };
}

/**
 * Remembers that someone shared a craft, once per person: by account when signed in, else by connection. Only a
 * scrambled code is kept, never the account or the address itself. Returns whether
 * this share was new, or null when there is no such craft.
 */
export async function recordShare(slug: string, person: string) {
  const template = await publishedTemplate(slug);
  if (!template) return null;
  const sharer = createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(`share:${person}`).digest("hex");
  const { data, error } = await createSupabaseServiceRoleClient()
    .from("template_shares")
    .upsert({ template_id: template.id, sharer }, { onConflict: "template_id,sharer", ignoreDuplicates: true })
    .select("template_id");
  if (error) throw new Error(`Unable to count a share: ${error.message}`);
  return (data ?? []).length > 0;
}
