import type { PublishedTemplate } from "@/lib/templates/types";

/** The picture that stands for a craft: its thumbnail, or the first gallery picture. */
export const craftImage = (craft: PublishedTemplate) => craft.thumbnailUrl ?? craft.galleryImages[0]?.url ?? null;
