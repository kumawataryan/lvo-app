import "server-only";

import { getCardsByIds, getCachedTemplateContent } from "@/lib/templates/cached";
import { getColoring, listColoring } from "@/lib/templates/coloring";
import { COLORING_CATEGORY } from "@/lib/templates/coloring-shared";
import type { TemplateCategory } from "@/lib/templates/types";

/** A craft in the coloring gallery. */
export type ColoringCard = { id: string; slug: string; title: string; picture: string | null; isFree: boolean; /** Its one page to color, or null when there are several to choose from. */ page: number | null; /** The types of Coloring it belongs to, by id. */ types: string[] };
/** A type of Coloring, like Animals. */
export type ColoringType = Pick<TemplateCategory, "id" | "slug" | "name" | "icon">;

/** The published crafts that can be colored, the newest first, each with its drawings. */
export async function listColoringCards() {
  const coloring = await listColoring();
  const cards = await getCardsByIds(Object.keys(coloring)).catch((error: unknown) => { console.error("Unable to load the coloring crafts", error); return []; });
  return cards.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).map((card) => ({ ...card, coloring: coloring[card.id] }));
}

export const toColoringCard = ({ id, slug, title, thumbnailUrl, galleryImages, isFree, categoryIds, coloring: { pages } }: Awaited<ReturnType<typeof listColoringCards>>[number]): ColoringCard => ({ id, slug, title, picture: thumbnailUrl ?? galleryImages[0]?.url ?? null, isFree, page: pages.length === 1 ? pages[0].page : null, types: categoryIds });

/** The types of Coloring that have any of these crafts, in the site's order. */
export function coloringTypes(categories: TemplateCategory[], cards: ColoringCard[]): ColoringType[] {
  const root = categories.find(({ slug }) => slug === COLORING_CATEGORY);
  return categories.filter(({ id, parentId }) => root && parentId === root.id && cards.some(({ types }) => types.includes(id))).map(({ id, slug, name, icon }) => ({ id, slug, name, icon }));
}

/** A published craft that can be colored, by its address. */
export async function getColoringSheet(slug: string) {
  const content = await getCachedTemplateContent(slug);
  const coloring = content && (await getColoring(content.template.id));
  return coloring ? { template: content.template, coloring } : null;
}
