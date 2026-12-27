/** One page of a craft that can be colored: its number in the printable, and the size of its drawing. */
export type ColoringPage = { page: number; width: number; height: number };
/** The drawings of a craft. They are kept as "<template id>/<set>/<page>.<type>", with "<page>-small" beside each. */
export type Coloring = { set: string; type: "webp" | "png"; pages: ColoringPage[] };

export const MAX_COLORING_PAGES = 60;
/** Both fit in one request: the host takes 4.5 MB. */
export const MAX_DRAWING_BYTES = 3_800_000;
export const MAX_SMALL_BYTES = 400_000;

/** The crafts of a list that can be colored online: how many, and the pictures of the first three. */
export type ColorOnline = { count: number; covers: string[] };

/** Where the site gives out a drawing (app/api/coloring). */
export const drawingAddress = (templateId: string, { set, type }: Coloring, page: number, small = false) => `/api/coloring/${templateId}/${set}/${page}${small ? "-small" : ""}.${type}`;

/** The address (slug) of the Coloring category. */
export const COLORING_CATEGORY = "coloring";

/** Only crafts whose main category is Coloring, or one of its types, can be colored online. */
export function isColoringCategory(categories: Array<{ id: string; slug: string; parentId: string | null }>, id: string | undefined) {
  const root = categories.find(({ slug }) => slug === COLORING_CATEGORY)?.id;
  return Boolean(root) && categories.some((category) => category.id === id && (category.id === root || category.parentId === root));
}
