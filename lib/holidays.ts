import type { TemplateSetSummary } from "@/lib/sets/types";

// The holidays the home page counts down to. A holiday is only shown when there is a published set for it, so a new
// one starts working by itself: publish a set with the holiday's name in its title or address.

/** The key of each holiday's name in messages/<language>/holidays.json. */
export type HolidayId = "newYear" | "republicDay" | "valentinesDay" | "stPatricksDay" | "holi" | "easter" | "earthDay" | "mothersDay" | "fathersDay" | "independenceDay" | "rakshaBandhan" | "teachersDay" | "halloween" | "diwali" | "childrensDay" | "thanksgiving" | "christmas";

/** What the home page needs to show a countdown. */
export type HolidayCountdown = { /** Where the name is found in the visitor's language. Without it, `name` is shown. */ id?: HolidayId; /** The name in English. */ name: string; /** The day itself, "2026-12-25". */ date: string; color: string; daysLeft: number; set: TemplateSetSummary };

type Holiday = { id: HolidayId; name: string; /** A set belongs to the holiday when its name or address has one of these words. */ words: string[]; color: string; /** Month and day for a year. Null when it is not known. */ on: (year: number) => [month: number, day: number] | null; /** Only shown in India, or only outside it. */ only?: "india" | "abroad" };

/** The nth (1 = first) given weekday of a month; weekday 0 is Sunday. */
const nth = (year: number, month: number, weekday: number, n: number): [number, number] => [month, 1 + ((weekday - new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 7) % 7) + (n - 1) * 7];
/** Easter Sunday in the western calendar (the anonymous Gregorian method). */
function easter(year: number): [number, number] {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const sum = h + l - 7 * m + 114;
  return [Math.floor(sum / 31), (sum % 31) + 1];
}
/** Holidays that follow the moon have no simple rule: add the coming years here. */
const listed = (dates: Record<number, [number, number]>) => (year: number) => dates[year] ?? null;

const HOLIDAYS: Holiday[] = [
  { id: "newYear", name: "New Year", words: ["new year"], color: "#1e3a8a", on: () => [1, 1] },
  { id: "republicDay", name: "Republic Day", words: ["republic day"], color: "#166534", on: () => [1, 26], only: "india" },
  { id: "valentinesDay", name: "Valentine’s Day", words: ["valentine"], color: "#be123c", on: () => [2, 14] },
  { id: "stPatricksDay", name: "St Patrick’s Day", words: ["patrick"], color: "#166534", on: () => [3, 17], only: "abroad" },
  { id: "holi", name: "Holi", words: ["holi"], color: "#a21caf", on: listed({ 2027: [3, 22], 2028: [3, 11] }) },
  { id: "easter", name: "Easter", words: ["easter"], color: "#6d28d9", on: easter },
  { id: "earthDay", name: "Earth Day", words: ["earth day"], color: "#166534", on: () => [4, 22] },
  { id: "mothersDay", name: "Mother’s Day", words: ["mother s day", "mothers day"], color: "#be185d", on: (year) => nth(year, 5, 0, 2) },
  { id: "fathersDay", name: "Father’s Day", words: ["father s day", "fathers day"], color: "#1e40af", on: (year) => nth(year, 6, 0, 3) },
  { id: "independenceDay", name: "Independence Day", words: ["independence day"], color: "#166534", on: () => [8, 15], only: "india" },
  { id: "rakshaBandhan", name: "Raksha Bandhan", words: ["raksha", "rakhi"], color: "#9f1239", on: listed({ 2027: [8, 17], 2028: [8, 5] }) },
  { id: "teachersDay", name: "Teachers’ Day", words: ["teacher s day", "teachers day"], color: "#1e40af", on: () => [9, 5], only: "india" },
  { id: "halloween", name: "Halloween", words: ["halloween"], color: "#9a3412", on: () => [10, 31] },
  { id: "diwali", name: "Diwali", words: ["diwali", "deepavali"], color: "#86198f", on: listed({ 2027: [10, 29], 2028: [10, 17] }) },
  { id: "childrensDay", name: "Children’s Day", words: ["children s day", "childrens day"], color: "#1e40af", on: () => [11, 14], only: "india" },
  { id: "thanksgiving", name: "Thanksgiving", words: ["thanksgiving"], color: "#9a3412", on: (year) => nth(year, 11, 4, 4), only: "abroad" },
  { id: "christmas", name: "Christmas", words: ["christmas", "xmas"], color: "#b01c2e", on: () => [12, 25] },
];

/** Further away than this, a countdown gives nobody a reason to print today. */
const SHOW_DAYS_BEFORE = 45;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from one date to another, both written "2026-12-25". */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

// Letters and numbers only, with a space at each end, so "holi" is found in "Holi colours" but not in "holidays".
const plain = (text: string) => ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
const belongs = (set: TemplateSetSummary, words: string[]) => {
  const text = `${plain(set.name)}${plain(set.slug)}`;
  return words.some((word) => text.includes(` ${word} `) || text.includes(` ${word}s `));
};

/** The nearest holiday that has a set to open. `today` is "2026-12-13". Null when none is close. */
export function nextHoliday(sets: TemplateSetSummary[], today: string, inIndia: boolean): HolidayCountdown | null {
  const year = Number(today.slice(0, 4));
  const found = HOLIDAYS.flatMap((holiday) => {
    if (holiday.only && (holiday.only === "india") !== inIndia) return [];
    const set = sets.find((item) => item.firstSlug && belongs(item, holiday.words));
    if (!set) return [];
    return [year, year + 1].flatMap((at) => {
      const day = holiday.on(at);
      if (!day) return [];
      const date = `${at}-${String(day[0]).padStart(2, "0")}-${String(day[1]).padStart(2, "0")}`;
      const daysLeft = daysBetween(today, date);
      return daysLeft >= 0 && daysLeft <= SHOW_DAYS_BEFORE ? [{ id: holiday.id, name: holiday.name, color: holiday.color, date, daysLeft, set }] : [];
    });
  });
  return found.sort((a, b) => a.daysLeft - b.daysLeft)[0] ?? null;
}
