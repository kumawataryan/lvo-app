export type TemplateCategoryInput = {
  name: string;
  slug: string;
  parentId: string | null;
  isActive: boolean;
  /** Left out when unchanged; null clears it. */
  heading?: string | null;
  subtext?: string | null;
};

export const HEADING_MAX = 80;
export const SUBTEXT_MIN = 160;
export const SUBTEXT_MAX = 170;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Slugs for the reserved pages that sit beside template categories, so a category can't take their URLs.
const RESERVED_SLUGS = new Set(["craft-classes", "stories"]);

export function isUuid(value: string) {
  return UUID_PATTERN.test(value);
}

export function slugifyCategoryName(name: string) {
  return name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

// Validates a request body for creating or updating a template category. Returns an error message or the cleaned input.
export function parseTemplateCategoryInput(body: unknown): { error: string } | { value: TemplateCategoryInput } {
  const data = (body ?? {}) as Record<string, unknown>;
  const name = typeof data.name === "string" ? data.name.trim().replace(/\s+/g, " ") : "";
  const slug = typeof data.slug === "string" && data.slug.trim() ? data.slug.trim().toLowerCase() : slugifyCategoryName(name);
  const parentId = typeof data.parentId === "string" && data.parentId ? data.parentId : null;

  if (!name || name.length > 60) return { error: "Enter a category name under 60 characters." };
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return { error: "The URL name can only use lowercase letters, numbers and single hyphens." };
  if (RESERVED_SLUGS.has(slug)) return { error: "That URL name is reserved. Choose another." };
  if (parentId && !isUuid(parentId)) return { error: "Choose a valid main category." };

  const text = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") || null : undefined);
  const heading = text(data.heading);
  const subtext = text(data.subtext);
  if (heading && heading.length > HEADING_MAX) return { error: `Keep the heading to ${HEADING_MAX} characters.` };
  if (subtext && (subtext.length < SUBTEXT_MIN || subtext.length > SUBTEXT_MAX)) return { error: `The subtext needs ${SUBTEXT_MIN}–${SUBTEXT_MAX} characters (it has ${subtext.length}).` };

  return {
    value: {
      name, slug, parentId, isActive: data.isActive !== false,
      ...(heading === undefined ? {} : { heading }),
      ...(subtext === undefined ? {} : { subtext }),
    },
  };
}
