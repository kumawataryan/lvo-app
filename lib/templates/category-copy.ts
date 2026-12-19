import english from "@/messages/en/categoriesCopy.json";

/**
 * Heading and subtext for each category page, by category slug. Keep every subtext between 160 and 170 characters.
 * The texts live in messages/en/categoriesCopy.json (and messages/es/categoriesCopy.json); this is the English set.
 */
export const CATEGORY_COPY: Record<string, { heading: string; subtext: string }> = english;

/**
 * The texts in the visitor's language: `useTranslations("categoriesCopy")` or `await getTranslations("categoriesCopy")`.
 * Its keys are category slugs read from the database, so they can't be checked while typing.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CategoryCopyTranslator = { (key: any): string; has: (key: any) => boolean };

/**
 * What a category page shows: the text saved by an admin, then the text above, then just the name.
 * Pass `t` to get the text above in the visitor's language; without it the English one is used.
 */
export function categoryCopy(category: { slug: string; name: string; heading?: string | null; subtext?: string | null }, t?: CategoryCopyTranslator) {
  const fallback = t ? (t.has(`${category.slug}.heading`) ? { heading: t(`${category.slug}.heading`), subtext: t(`${category.slug}.subtext`) } : undefined) : CATEGORY_COPY[category.slug];
  return { heading: category.heading || fallback?.heading || category.name, subtext: category.subtext || fallback?.subtext || "" };
}
