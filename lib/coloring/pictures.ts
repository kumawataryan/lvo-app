import type { Sheet } from "./works";

/** A page of a craft from the admin that can be colored online (lib/templates/coloring.ts). */
type CraftPage = Pick<Sheet, "slug" | "page" | "only">;
/** A picture to open in the tool. */
export type OpenPicture = { id: string; name: string; src: string; width: number; height: number; craft: CraftPage };

/** What the works of a craft's page are kept under. (Its address can change, its id does not.) */
export const pictureIdOf = (templateId: string, page: number) => `${templateId}:${page}`;
/** Where a picture is colored. */
export const colorPath = ({ slug, page, only }: CraftPage) => `/color-online/${slug}${only ? "" : `?page=${page}`}`;
export const workPath = (id: string, craft: CraftPage) => { const path = colorPath(craft); return `${path}${path.includes("?") ? "&" : "?"}work=${id}`; };
