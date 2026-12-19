import type { ContentI18n } from "@/lib/content/localize";

/**
 * About how long one craft keeps a child busy, in minutes: little ones stop sooner than older ones. These are our own
 * rough estimates, used to turn crafts into time away from screens, so say "about" wherever the time is shown.
 * Without an age it is half an hour.
 */
export function craftMinutes(age: number | null) {
  if (age === null) return 30;
  if (age <= 3) return 15;
  if (age <= 5) return 25;
  if (age <= 8) return 35;
  return 45;
}

/** How many crafts someone got in a month: this one, or the last one while this one is new. */
export type CraftMonth = { /** "December" */ name: string; crafts: number };

/** Just enough of a craft to show its picture and lead to it. */
export type CraftPeek = { slug: string; name: string; image: string | null; /** Translations, present only until localizeContent() has applied them. */ i18n?: ContentI18n };

/** A saved craft the person has not downloaded yet. */
export type SavedPeek = CraftPeek & { id: string };

export type HomeHighlights = { /** Crafts published in the last seven days. Null when there are too few to mention. */ fresh: { count: number; crafts: CraftPeek[] } | null; /** This week's three most downloaded crafts, or none. */ favourites: CraftPeek[] };
