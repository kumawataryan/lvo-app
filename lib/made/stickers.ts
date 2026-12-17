// Stickers a child collects by making crafts. Worked out from what they made ("We made it!"), so nothing is stored
// about them: change a rule here and every sticker book follows. Used by the browser and the server alike.

/** One "We made it!" of one child: the day it was made ("2026-12-18") and whether a photo came with it. */
export type MadeEntry = { madeOn: string; hasPhoto: boolean };

export type StickerId = "first" | "photo" | "weekend" | "busy-week" | "five" | "ten" | "three-weeks" | "twenty-five" | "fifty";

export type Sticker = {
  id: StickerId;
  name: string;
  emoji: string;
  /** The sticker's own colour, behind the emoji. */
  color: string;
  /** How to get it, shown under a sticker not yet earned. */
  how: string;
};

/** In the order a child usually collects them. */
export const STICKERS: Sticker[] = [
  { id: "first", name: "First craft", emoji: "🎨", color: "#ffd6e0", how: "Make your first craft" },
  // Hidden while photo upload is not offered: it could never be earned. Put it back with the photo step.
  // { id: "photo", name: "Say cheese", emoji: "📸", color: "#d4ecff", how: "Add a photo of a craft" },
  { id: "weekend", name: "Weekend maker", emoji: "🌈", color: "#fff1b8", how: "Make a craft on a weekend" },
  { id: "five", name: "High five", emoji: "🖐️", color: "#dff5d8", how: "Make 5 crafts" },
  { id: "busy-week", name: "Busy bee", emoji: "🐝", color: "#ffe7c2", how: "Make 3 crafts in one week" },
  { id: "ten", name: "Craft star", emoji: "⭐", color: "#fff3a6", how: "Make 10 crafts" },
  { id: "three-weeks", name: "On a roll", emoji: "🔥", color: "#ffd9cc", how: "Make a craft 3 weeks in a row" },
  { id: "twenty-five", name: "Super crafter", emoji: "🏆", color: "#e9dcff", how: "Make 25 crafts" },
  { id: "fifty", name: "Craft legend", emoji: "👑", color: "#ffe1f3", how: "Make 50 crafts" },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
/** The Monday that starts the day's week, as a day number. */
const weekOf = (day: string) => { const n = dayNumber(day); return n - ((new Date(n * DAY_MS).getUTCDay() + 6) % 7); };
const isWeekend = (day: string) => { const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); return weekday === 0 || weekday === 6; };

/** The stickers these crafts earn, in STICKERS order. */
export function earnedStickers(made: MadeEntry[]): StickerId[] {
  const count = made.length;
  const weeks = new Map<number, number>();
  for (const entry of made) weeks.set(weekOf(entry.madeOn), (weeks.get(weekOf(entry.madeOn)) ?? 0) + 1);
  const sortedWeeks = [...weeks.keys()].sort((a, b) => a - b);
  let run = 0, bestRun = 0;
  sortedWeeks.forEach((week, index) => { run = index && week - sortedWeeks[index - 1] === 7 ? run + 1 : 1; bestRun = Math.max(bestRun, run); });
  const has: Record<StickerId, boolean> = {
    first: count >= 1,
    photo: made.some((entry) => entry.hasPhoto),
    weekend: made.some((entry) => isWeekend(entry.madeOn)),
    five: count >= 5,
    "busy-week": [...weeks.values()].some((crafts) => crafts >= 3),
    ten: count >= 10,
    "three-weeks": bestRun >= 3,
    "twenty-five": count >= 25,
    fifty: count >= 50,
  };
  return STICKERS.filter((sticker) => has[sticker.id]).map((sticker) => sticker.id);
}

/** Stickers in `after` that were not in `before`: the ones just earned. */
export function newStickers(before: StickerId[], after: StickerId[]): Sticker[] {
  const had = new Set(before);
  return STICKERS.filter((sticker) => after.includes(sticker.id) && !had.has(sticker.id));
}

const COUNT_GOALS: Array<[StickerId, number]> = [["first", 1], ["five", 5], ["ten", 10], ["twenty-five", 25], ["fifty", 50]];

/** The next count sticker and how far along the child is: "3 more crafts to Craft star". Null once all are earned. */
export function nextCountGoal(count: number): { sticker: Sticker; goal: number; left: number } | null {
  const next = COUNT_GOALS.find(([, goal]) => count < goal);
  if (!next) return null;
  return { sticker: STICKERS.find((sticker) => sticker.id === next[0])!, goal: next[1], left: next[1] - count };
}

/** The day in the browser's own time zone: "2026-12-18". */
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
