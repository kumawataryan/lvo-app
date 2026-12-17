"use client";

import { useEffect, useSyncExternalStore } from "react";

import type { TemplateCounts } from "@/lib/templates/counts-shared";

// Each craft's numbers are read once per visit. After that, this person's own likes, shares, saves, downloads and prints are added
// here, so the number moves the moment they tap.
const counts = new Map<string, TemplateCounts>();
const asked = new Set<string>();
const shared = new Set<string>();
const listeners = new Set<() => void>();

function set(slug: string, next: TemplateCounts) {
  counts.set(slug, next);
  listeners.forEach((listener) => listener());
}

async function load(slug: string) {
  if (asked.has(slug)) return;
  asked.add(slug);
  try {
    const response = await fetch(`/api/templates/${encodeURIComponent(slug)}/counts`);
    if (!response.ok) throw new Error(String(response.status));
    set(slug, await response.json() as TemplateCounts);
  } catch {
    // The page works without the numbers: they are known to be missing, and asked for again next time.
    asked.delete(slug);
    if (!counts.has(slug)) set(slug, { id: "", likes: null, shares: null, saves: null, downloads: null, prints: null });
  }
}

/** Moves one number by this person's own action. Does nothing until the craft's numbers are loaded. */
export function bumpCount(slug: string, what: "likes" | "shares" | "saves" | "downloads" | "prints", by: 1 | -1) {
  const current = counts.get(slug);
  if (current?.[what] == null) return;
  set(slug, { ...current, [what]: Math.max(0, current[what] + by) });
}

/** This family just made the craft for the first time: one more family, also this week. */
export function bumpMadeById(templateId: string) {
  for (const [slug, current] of counts) {
    if (current.id !== templateId || current.made == null) continue;
    set(slug, { ...current, made: current.made + 1, madeThisWeek: (current.madeThisWeek ?? 0) + 1 });
  }
}

/** As above, where only the craft's id is known. */
export function bumpCountById(templateId: string, what: "likes" | "saves" | "downloads" | "prints", by: 1 | -1) {
  for (const [slug, current] of counts) if (current.id === templateId) bumpCount(slug, what, by);
}

/** Counts a share. Each person counts once per craft, ever: the server says whether this one was new. */
export function countShare(slug: string) {
  if (shared.has(slug)) return;
  shared.add(slug);
  void fetch(`/api/templates/${encodeURIComponent(slug)}/share`, { method: "POST", keepalive: true })
    .then(async (response) => {
      if (!response.ok) throw new Error(String(response.status));
      if ((await response.json() as { counted?: boolean }).counted) bumpCount(slug, "shares", 1);
    })
    .catch(() => shared.delete(slug));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** The numbers for the craft on screen, or null until they arrive. */
export function useTemplateCounts(slug: string) {
  useEffect(() => { void load(slug); }, [slug]);
  return useSyncExternalStore(subscribe, () => counts.get(slug) ?? null, () => null);
}
