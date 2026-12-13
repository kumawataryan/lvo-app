/** Pictures of the first pages of a craft's printable, and how many pages it has in all. */
export type SheetPreviews = { images: string[]; pageCount: number };

/** At most this many pages are shown. */
export const MAX_PREVIEW_PAGES = 6;
/** One picture is far smaller than this; anything bigger is not one of ours. */
export const MAX_PREVIEW_BYTES = 500_000;
