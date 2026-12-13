/** What people did with a craft. `downloads` includes the prints made before the two were told apart. Null: that number could not be read. */
export type TemplateCounts = { id: string; likes: number | null; shares: number | null; saves: number | null; downloads: number | null; prints: number | null; /** Whether the craft also has a US Letter file. Absent when that is not known. */ letter?: boolean };

/** 950 → "950", 1240 → "1.2K". */
export function shortCount(count: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(count);
}
