import type { ContentI18n } from "@/lib/content/localize";
import type { PublishedTemplate } from "@/lib/templates/types";

/** A set as shown on a card: its name, how many crafts, and the covers of its crafts, in order, for the grid. */
export type TemplateSetSummary = { id: string; slug: string; name: string; description: string; count: number; covers: string[]; /** Slug of the first craft, where the set card leads. */ firstSlug: string | null; /** Translations, present only until localizeContent() has applied them. */ i18n?: ContentI18n };

/** A whole set, with its crafts in order. */
export type TemplateSetDetail = TemplateSetSummary & { /** Whether the combined file for the whole set was uploaded. */ hasPrintable: boolean; items: PublishedTemplate[] };

/** A set as the admin screen edits it, drafts included. */
export type AdminSet = { id: string; slug: string; name: string; description: string; status: "draft" | "published"; printablePath: string | null; items: Array<{ id: string; title: string; image: string | null; published: boolean }> };

/** The picture that stands for a craft on a small tile. */
export const setCover = (template: Pick<PublishedTemplate, "thumbnailUrl" | "galleryImages">) => template.thumbnailUrl ?? template.galleryImages?.[0]?.url ?? null;
