// "Today's pick": one craft a day for each child, the same all day on every device, a new one tomorrow.
// The home page and the Friday notification choose with the same rule, so what the notification names is what the
// page shows. Shared by the browser and the server.

import { templateQueryString } from "@/lib/templates/page-query";

type Kid = { id: string; birthYear: number; gender: string | null };

export const kidAge = (birthYear: number, year = new Date().getFullYear()) => Math.min(Math.max(year - birthYear, 0), 16);

/** The list a child's pick comes from: crafts for their age, the same list as the child's button on the home page. */
export function pickQuery(kid: Kid) {
  const age = kidAge(kid.birthYear);
  return templateQueryString({ ageMin: age, ageMax: age, gender: kid.gender === "boy" || kid.gender === "girl" ? kid.gender : undefined });
}

/** A steady number from text (FNV-1a), so the same child on the same day always lands on the same craft. */
function hash(text: string) {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

/**
 * The child's craft for the day ("2026-12-18"), from `crafts` (the first page of `pickQuery`). Only the child and the
 * day decide it, never what has loaded so far, so it doesn't change during a visit or between the notification and the page.
 */
export function pickForDay<T>(crafts: T[], kidId: string, day: string): T | null {
  if (!crafts.length) return null;
  return crafts[hash(`${kidId}:${day}`) % crafts.length];
}
