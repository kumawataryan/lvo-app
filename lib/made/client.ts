"use client";

import { translator } from "@/i18n/outside-react";
import { loadSupabase } from "@/lib/supabase/lazy";
import type { OptimizedPhoto } from "./photo";
import { earnedStickers, localDay, newStickers, type MadeEntry, type Sticker } from "./stickers";

// "We made it!" from the browser. Everything goes straight to the database as the signed-in person: the table's
// rules (supabase/migrations/202612180001_craft_completions.sql) let a family write only for its own kids and folder.

export const PHOTO_BUCKET = "craft-photos";

export type MadeKid = { id: string; name: string; avatar: string; birthYear: number; gender: string | null };
/** One child's "We made it!" of this craft. */
export type MadeOfCraft = { kidId: string; madeOn: string; photoPath: string | null };

async function signedInUserId() {
  const supabase = await loadSupabase();
  const { data } = await supabase.auth.getSession();
  return { supabase, userId: data.session?.user.id ?? null };
}

/** The signed-in person's children, oldest first as they were added. Null when nobody is signed in. */
export async function loadMadeKids(): Promise<MadeKid[] | null> {
  const { supabase, userId } = await signedInUserId();
  if (!userId) return null;
  const { data, error } = await supabase.from("kids").select("id, name, avatar, birth_year, gender").eq("user_id", userId).order("sort_order");
  if (error) throw new Error(error.message);
  return (data ?? []).map((kid: { id: string; name: string; avatar: string; birth_year: number; gender: string | null }) => ({ id: kid.id, name: kid.name, avatar: kid.avatar, birthYear: kid.birth_year, gender: kid.gender }));
}

/** Who in the family has made this craft, newest first. */
export async function loadMadeOfCraft(templateId: string): Promise<MadeOfCraft[]> {
  const { supabase, userId } = await signedInUserId();
  if (!userId) return [];
  const { data, error } = await supabase.from("craft_completions").select("kid_id, made_on, photo_path").eq("template_id", templateId).order("made_on", { ascending: false });
  if (error) return [];
  return (data ?? []).map((row: { kid_id: string; made_on: string; photo_path: string | null }) => ({ kidId: row.kid_id, madeOn: row.made_on, photoPath: row.photo_path }));
}

/** Everything these children have made, by child. */
async function entriesByKid(kidIds: string[]) {
  const supabase = await loadSupabase();
  const { data, error } = await supabase.from("craft_completions").select("kid_id, made_on, photo_path").in("kid_id", kidIds).limit(5000);
  if (error) throw new Error(error.message);
  const byKid = new Map<string, MadeEntry[]>(kidIds.map((id) => [id, []]));
  for (const row of (data ?? []) as Array<{ kid_id: string; made_on: string; photo_path: string | null }>) byKid.get(row.kid_id)?.push({ madeOn: row.made_on, hasPhoto: Boolean(row.photo_path) });
  return byKid;
}

/** The children who made something today, for the "Done today" mark on Today’s pick. */
export async function loadMadeToday(kidIds: string[]): Promise<Set<string>> {
  if (!kidIds.length) return new Set();
  const supabase = await loadSupabase();
  const { data } = await supabase.from("craft_completions").select("kid_id").in("kid_id", kidIds).eq("made_on", localDay());
  return new Set((data ?? []).map((row: { kid_id: string }) => row.kid_id));
}

/** How many stickers each child has. */
export async function loadStickerCounts(kidIds: string[]): Promise<Map<string, number>> {
  if (!kidIds.length) return new Map();
  const byKid = await entriesByKid(kidIds).catch(() => new Map<string, MadeEntry[]>());
  return new Map([...byKid].map(([id, entries]) => [id, earnedStickers(entries).length]));
}

export type MadeResult = Array<{ kidId: string; count: number; earned: Sticker[] }>;

/**
 * Marks the craft as made today by these children, with the photo if there is one, and says which stickers that
 * earned each of them. Marking it again on the same day changes nothing, except that a new photo replaces the old one.
 */
export async function markMade({ templateId, kidIds, photo }: { templateId: string; kidIds: string[]; photo: OptimizedPhoto | null }): Promise<MadeResult> {
  const { supabase, userId } = await signedInUserId();
  if (!userId) throw new Error(translator("made")("signInAgain"));
  if (!kidIds.length) throw new Error(translator("made")("chooseWho"));
  const before = await entriesByKid(kidIds);

  let photoPath: string | null = null;
  if (photo) {
    photoPath = `${userId}/${crypto.randomUUID()}.${photo.extension}`;
    const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(photoPath, photo.blob, { contentType: photo.extension === "webp" ? "image/webp" : "image/jpeg", cacheControl: "31536000", upsert: false });
    if (error) throw new Error(translator("made")("photoUploadFailed"));
  }

  const madeOn = localDay();
  // Without a photo the row leaves photo_path out, so marking again never wipes a photo added earlier that day.
  const rows = kidIds.map((kidId) => ({ user_id: userId, kid_id: kidId, template_id: templateId, made_on: madeOn, ...(photoPath ? { photo_path: photoPath } : {}) }));
  const { error } = await supabase.from("craft_completions").upsert(rows, { onConflict: "kid_id,template_id,made_on" });
  if (error) {
    if (photoPath) await supabase.storage.from(PHOTO_BUCKET).remove([photoPath]);
    throw new Error(translator("made")("saveFailed"));
  }

  const after = await entriesByKid(kidIds);
  return kidIds.map((kidId) => {
    const entries = after.get(kidId) ?? [];
    return { kidId, count: entries.length, earned: newStickers(earnedStickers(before.get(kidId) ?? []), earnedStickers(entries)) };
  });
}

/** A link that shows a private photo for an hour. */
export async function photoUrl(path: string): Promise<string | null> {
  const supabase = await loadSupabase();
  const { data } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
