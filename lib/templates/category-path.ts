/** A subcategory's part of the address: "diy-paper" inside "diy" is "paper"; other slugs are used as they are. */
export function categorySegment(parentSlug: string, slug: string) {
  const prefix = `${parentSlug}-`;
  return slug.startsWith(prefix) && slug.length > prefix.length ? slug.slice(prefix.length) : slug;
}

/** /categories/diy, or /categories/diy/paper for a subcategory. */
export function categoryPath(parentSlug: string, slug?: string | null) {
  return slug ? `/categories/${parentSlug}/${categorySegment(parentSlug, slug)}` : `/categories/${parentSlug}`;
}
