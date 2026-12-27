import type { TemplateDifficulty, TemplateGender } from "./types";

export const PAGE_SIZE = 24;
const MAX_OFFSET = 100_000;
const SORTS = ["popular", "new"] as const;

/** What a list of template cards is filtered and sorted by. Used by the browser, the API and the database query. */
export type TemplateQuery = {
  category?: string;
  /** Only crafts that can be colored on the site. */
  color?: true;
  ageMin?: number;
  ageMax?: number;
  difficulty?: TemplateDifficulty;
  free?: true;
  gender?: TemplateGender;
  sort?: (typeof SORTS)[number];
};

/** Always the same text for the same filters, so every visitor shares one cached response. */
export function templateQueryString(query: TemplateQuery) {
  const params = new URLSearchParams();
  for (const key of ["ageMax", "ageMin", "category", "color", "difficulty", "free", "gender", "sort"] as const) {
    const value = query[key];
    if (value !== undefined) params.set(key, value === true ? "1" : String(value));
  }
  return params.toString();
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Strict on purpose: unknown or odd parameters would create endless uncached variations of the same list. */
export function parseTemplateQuery(params: URLSearchParams): { query: TemplateQuery; offset: number } | null {
  const query: TemplateQuery = {};
  let offset = 0;
  const seen = new Set<string>();
  for (const [key, value] of params) {
    if (seen.has(key)) return null;
    seen.add(key);
    if (key === "offset") {
      offset = Number(value);
      if (!/^\d{1,6}$/.test(value) || offset > MAX_OFFSET || offset % PAGE_SIZE) return null;
    } else if (key === "v") {
      // Only keeps later pages in step with the first one (see fetchTemplatePage); it does not change the result.
      if (!/^\d{1,6}$/.test(value)) return null;
    } else if (key === "category") {
      if (!SLUG.test(value) || value.length > 80) return null;
      query.category = value;
    } else if (key === "ageMin" || key === "ageMax") {
      if (!/^\d{1,2}$/.test(value) || Number(value) > 16) return null;
      query[key] = Number(value);
    } else if (key === "difficulty" && (value === "easy" || value === "medium" || value === "advanced")) query.difficulty = value;
    else if (key === "color" && value === "1") query.color = true;
    else if (key === "free" && value === "1") query.free = true;
    else if (key === "gender" && (value === "boy" || value === "girl")) query.gender = value;
    else if (key === "sort" && (value === "popular" || value === "new")) query.sort = value;
    else return null;
  }
  return { query, offset };
}
